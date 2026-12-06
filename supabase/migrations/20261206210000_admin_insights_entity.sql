-- Visitor insights, part 5: the numbers for one comedian, group, tour or show.
-- The daily numbers and the breakdown move into private helpers that take an
-- optional list of pages (null = whole site); the site-wide admin functions
-- keep their names and results. admin_insights_entity() returns one item's
-- name, daily numbers, sources/places/devices and its shows.
-- A comedian or group covers its own page and the shows it performs in; a tour
-- covers its page and its dates; a show covers its page and ticket clicks.

create or replace function private.insights_scope(p_kind text, p_id uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'comedian' then array[p_id] || coalesce((select array_agg(distinct show_id) from public.show_performers where comedian_id = p_id), '{}')
    when 'group' then array[p_id] || coalesce((select array_agg(distinct show_id) from public.show_performers where group_id = p_id), '{}')
    when 'tour' then array[p_id] || coalesce((select array_agg(id) from public.shows where tour_id = p_id), '{}')
    when 'show' then array[p_id]
  end;
$$;
revoke all on function private.insights_scope(text, uuid) from public, anon, authenticated;

create or replace function private.insights_daily(p_ids uuid[], p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    with s as (
      select day,
             sum(count) filter (where kind like '%\_view')::int as views,
             sum(count) filter (where kind = 'show_view')::int as show_views,
             sum(count) filter (where kind = 'ticket_click')::int as clicks
      from public.page_stats
      where day between p_from and p_to and (p_ids is null or entity_id = any(p_ids))
      group by day
    ),
    v as (
      select day, count(distinct visitor)::int as people
      from public.visits
      where day between p_from and p_to and visitor is not null and (p_ids is null or entity_id = any(p_ids))
      group by day
    ),
    sh as (
      select (starts_at at time zone 'Africa/Cairo')::date as day, count(*)::int as shows
      from public.shows
      where status in ('published', 'sold_out')
        and (starts_at at time zone 'Africa/Cairo')::date between p_from and p_to
        and (p_ids is null or id = any(p_ids))
      group by 1
    ),
    days as (select day from s union select day from v union select day from sh)
    select jsonb_agg(jsonb_build_object(
             'day', d.day,
             'views', coalesce(s.views, 0),
             'show_views', coalesce(s.show_views, 0),
             'clicks', coalesce(s.clicks, 0),
             'people', coalesce(v.people, 0),
             'shows', coalesce(sh.shows, 0)) order by d.day)
    from days d
    left join s on s.day = d.day
    left join v on v.day = d.day
    left join sh on sh.day = d.day
  ), '[]'::jsonb);
$$;
revoke all on function private.insights_daily(uuid[], date, date) from public, anon, authenticated;

create or replace function private.insights_breakdown(p_ids uuid[], p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with v as (
    select kind, source, device, country, city
    from public.visits
    where day between p_from and p_to and (p_ids is null or entity_id = any(p_ids))
  ),
  views as (select * from v where kind <> 'ticket_click')
  select jsonb_build_object(
    'views', (select count(*) from views),
    'sources', coalesce((
      select jsonb_agg(jsonb_build_object('key', s.source, 'views', s.views, 'clicks', s.clicks) order by s.views desc, s.clicks desc)
      from (select source,
                   count(*) filter (where kind <> 'ticket_click')::int as views,
                   count(*) filter (where kind = 'ticket_click')::int as clicks
            from v group by source) s), '[]'::jsonb),
    'devices', coalesce((
      select jsonb_agg(jsonb_build_object('key', d.device, 'views', d.n) order by d.n desc)
      from (select device, count(*)::int as n from views group by device) d), '[]'::jsonb),
    'countries', coalesce((
      select jsonb_agg(jsonb_build_object('key', c.country, 'views', c.n) order by c.n desc)
      from (select coalesce(country, '') as country, count(*)::int as n
            from views group by 1 order by 2 desc limit 12) c), '[]'::jsonb),
    'cities', coalesce((
      select jsonb_agg(jsonb_build_object('key', c.city, 'country', c.country, 'views', c.n) order by c.n desc)
      from (select city, country, count(*)::int as n
            from views where city is not null
            group by city, country having count(*) >= 3
            order by 3 desc limit 12) c), '[]'::jsonb)
  );
$$;
revoke all on function private.insights_breakdown(uuid[], date, date) from public, anon, authenticated;

-- Site-wide functions (parts 2 and 3) now use the helpers; same results.
create or replace function public.admin_insights_daily(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    return '[]'::jsonb;
  end if;
  return private.insights_daily(null, p_from, p_to);
end;
$$;

create or replace function public.admin_insights_breakdown(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    return null;
  end if;
  return private.insights_breakdown(null, p_from, p_to);
end;
$$;

-- One item: p_kind is 'comedian', 'group', 'tour' or 'show', p_slug its web address.
-- p_prev_from/p_prev_to: the period before, for the comparison.
create or replace function public.admin_insights_entity(p_kind text, p_slug text, p_from date, p_to date, p_prev_from date, p_prev_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text;
  v_extra jsonb := '{}'::jsonb;
  v_ids uuid[];
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800
     or p_prev_from is null or p_prev_to is null or p_prev_to < p_prev_from or p_prev_to - p_prev_from > 800 then
    return null;
  end if;

  if p_kind = 'comedian' then
    select id, name into v_id, v_name from public.comedians where slug = p_slug;
  elsif p_kind = 'group' then
    select id, name, jsonb_build_object('club', is_club) into v_id, v_name, v_extra from public.comedy_groups where slug = p_slug;
  elsif p_kind = 'tour' then
    select id, name into v_id, v_name from public.tours where slug = p_slug;
  elsif p_kind = 'show' then
    select id, title, jsonb_build_object('starts_at', starts_at) into v_id, v_name, v_extra from public.shows where slug = p_slug;
  end if;
  if v_id is null then
    return null;
  end if;

  v_ids := private.insights_scope(p_kind, v_id);
  return jsonb_build_object(
    'kind', p_kind,
    'name', v_name,
    'slug', p_slug,
    'extra', v_extra,
    'daily', private.insights_daily(v_ids, p_from, p_to),
    'prev', private.insights_daily(v_ids, p_prev_from, p_prev_to),
    'breakdown', private.insights_breakdown(v_ids, p_from, p_to),
    'shows', case when p_kind = 'show' then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('title', t.title, 'slug', t.slug, 'starts_at', t.starts_at,
                                          'views', t.views, 'people', t.people, 'clicks', t.clicks) order by t.starts_at desc)
      from (
        select s.title, s.slug, s.starts_at,
               coalesce((select sum(count) from public.page_stats where entity_id = s.id and kind = 'show_view' and day between p_from and p_to), 0)::int as views,
               coalesce((select sum(count) from public.page_stats where entity_id = s.id and kind = 'ticket_click' and day between p_from and p_to), 0)::int as clicks,
               (select count(distinct (day, visitor)) from public.visits
                 where entity_id = s.id and kind <> 'ticket_click' and visitor is not null and day between p_from and p_to)::int as people
        from public.shows s
        where s.id = any(v_ids) and s.status in ('published', 'sold_out', 'cancelled')
        order by s.starts_at desc
        limit 40
      ) t where t.views + t.clicks > 0 or t.starts_at >= now()), '[]'::jsonb) end
  );
end;
$$;

revoke all on function public.admin_insights_entity(text, text, date, date, date, date) from public;
grant execute on function public.admin_insights_entity(text, text, date, date, date, date) to authenticated;
