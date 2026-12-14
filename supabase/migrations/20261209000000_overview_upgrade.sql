-- Admin Overview upgrade (Dina, 9 Dec 2026).
-- 1. Spotlight clicks are now also counted per day, so they can follow the Overview dates.
-- 2. Ticket clicks by site for any dates, every site (none cut off), Platinumlist city sites as one.
-- 3. admin_overview_numbers(from, to): the Right now and In this period numbers.
-- 4. admin_attention(): the Needs attention cards.
-- The old admin_overview() and admin_ticket_sites() stay as they are, so the live site keeps
-- working until the new code is merged. Everything here is read only for the super admin.

-- ---------------------------------------------------------------------------
-- 1. Spotlight clicks per day and show (daily totals only, like page_stats).
-- ---------------------------------------------------------------------------
create table if not exists public.spotlight_clicks (
  day date not null default (now() at time zone 'Africa/Cairo')::date,
  show_id uuid not null references public.shows (id) on delete cascade,
  count integer not null default 0,
  primary key (show_id, day)
);
create index if not exists spotlight_clicks_day_idx on public.spotlight_clicks (day);
alter table public.spotlight_clicks enable row level security;
-- No policies: read and written only through the functions below.
revoke all on public.spotlight_clicks from anon, authenticated;

-- record_page_stat: same as before, and a Spotlight click that matched a live placement
-- also adds one to that day's spotlight_clicks.
create or replace function public.record_page_stat(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_site text;
  v_placement uuid;
begin
  if p_id is null then
    return;
  end if;

  if p_kind in ('spotlight_view', 'spotlight_click') then
    update public.spotlight_placements sp
    set impressions = sp.impressions + case when p_kind = 'spotlight_view' then 1 else 0 end,
        clicks = sp.clicks + case when p_kind = 'spotlight_click' then 1 else 0 end
    where sp.id = (select p.id from public.spotlight_placements p
                   where p.show_id = p_id and now() between p.starts_at and p.ends_at
                   order by p.priority desc, p.starts_at limit 1)
    returning sp.id into v_placement;
    if p_kind = 'spotlight_click' and v_placement is not null then
      insert into public.spotlight_clicks (show_id, count)
      values (p_id, 1)
      on conflict (show_id, day) do update set count = public.spotlight_clicks.count + 1;
    end if;
    return;
  end if;

  if not (
    (p_kind = 'comedian_view' and exists (select 1 from public.comedians where id = p_id and status = 'published'))
    or (p_kind = 'group_view' and exists (select 1 from public.comedy_groups where id = p_id and status = 'published'))
    or (p_kind = 'tour_view' and exists (select 1 from public.tours where id = p_id and status = 'published'))
    or (p_kind in ('show_view', 'ticket_click')
        and exists (select 1 from public.shows where id = p_id and status in ('published', 'sold_out', 'cancelled')))
  ) then
    return;
  end if;

  insert into public.page_stats (kind, entity_id, count)
  values (p_kind, p_id, 1)
  on conflict (entity_id, kind, day) do update set count = public.page_stats.count + 1;

  if p_kind = 'ticket_click' then
    select private.ticket_site(s.ticket_url) into v_site from public.shows s where s.id = p_id;
    if v_site is not null then
      insert into public.ticket_clicks (show_id, site, count)
      values (p_id, v_site, 1)
      on conflict (show_id, site, day) do update set count = public.ticket_clicks.count + 1;
    end if;
  end if;
end;
$$;

revoke all on function public.record_page_stat(text, uuid) from public;
grant execute on function public.record_page_stat(text, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Ticket clicks by site for any dates.
-- ---------------------------------------------------------------------------
-- One name per ticket company: riyadh.platinumlist.net and doha.platinumlist.net are Platinumlist.
create or replace function private.ticket_brand(p_site text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_site ~ '(^|\.)platinumlist\.net$' then 'platinumlist.net' else p_site end;
$$;

create or replace function public.admin_ticket_sites_range(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_total int;
  v_by_site int;
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    return null;
  end if;
  v_total := (select coalesce(sum(count), 0) from public.page_stats
              where kind = 'ticket_click' and day between p_from and p_to);
  v_by_site := (select coalesce(sum(count), 0) from public.ticket_clicks where day between p_from and p_to);
  return jsonb_build_object(
    'total', v_total,
    -- Clicks counted before sites were (27 Nov 2026, morning) have no site.
    'unrecorded', greatest(v_total - v_by_site, 0),
    'sites', coalesce((
      select jsonb_agg(jsonb_build_object('site', t.site, 'clicks', t.clicks, 'shows', t.shows) order by t.clicks desc, t.site)
      from (select private.ticket_brand(site) as site, sum(count)::int as clicks, count(distinct show_id)::int as shows
            from public.ticket_clicks
            where day between p_from and p_to
            group by 1) t), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_ticket_sites_range(date, date) from public;
grant execute on function public.admin_ticket_sites_range(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Overview numbers. "Right now" ignores the dates; the rest counts p_from..p_to (Cairo days).
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview_numbers(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    return null;
  end if;

  return jsonb_build_object(
    -- Right now
    'upcoming_shows', (select count(*) from public.shows where status in ('published', 'sold_out') and starts_at >= now()),
    'upcoming_7', (select count(*) from public.shows where status in ('published', 'sold_out')
                     and starts_at between now() and now() + interval '7 days'),
    'active_tours', (select count(*) from public.tours t where t.status = 'published'
                       and exists (select 1 from public.shows s where s.tour_id = t.id and s.starts_at >= now()
                                   and s.status in ('published', 'sold_out'))),
    'comedians', (select count(*) from public.comedians where status = 'published'),
    'comedians_verified', (select count(*) from public.comedians where status = 'published' and verified),
    'groups', (select count(*) from public.comedy_groups where status = 'published'),
    'clubs', (select count(*) from public.comedy_groups where status = 'published' and is_club),
    'organisers', (select count(*) from public.comedy_groups where status = 'published' and is_organiser),
    'venues', (select count(*) from public.venues where status = 'published'),
    'venue_cities', (select count(distinct city_id) from public.venues where status = 'published'),
    'accounts', (select jsonb_build_object(
                   'total', count(*),
                   'members', count(*) filter (where x.role = 'member'),
                   'moderators', count(*) filter (where x.role = 'moderator'),
                   'managers', count(*) filter (where x.role = 'manager'))
                 from (select private.account_role(a.id) as role from public.accounts a where not a.is_super_admin) x),
    'followers', (select followers from public.instagram_daily order by day desc limit 1),
    'followers_week', (select followers from public.instagram_daily where day <= v_today - 7 order by day desc limit 1),
    -- In this period
    'people', (select coalesce(sum(n), 0) from (
                 select count(distinct visitor) as n from public.visits
                 where day between p_from and p_to and visitor is not null group by day) d),
    'views', (select coalesce(sum(count), 0) from public.page_stats where day between p_from and p_to and kind like '%\_view'),
    'clicks', (select coalesce(sum(count), 0) from public.page_stats where day between p_from and p_to and kind = 'ticket_click'),
    'spotlight_clicks', (select coalesce(sum(count), 0) from public.spotlight_clicks where day between p_from and p_to),
    'spotlight_clicks_total', (select coalesce(sum(clicks), 0) from public.spotlight_placements),
    'spotlight_daily_since', coalesce((select min(day) from public.spotlight_clicks), v_today),
    'followers_end', (select followers from public.instagram_daily where day <= p_to order by day desc limit 1),
    'followers_start', coalesce(
       (select followers from public.instagram_daily where day < p_from order by day desc limit 1),
       (select followers from public.instagram_daily where day between p_from and p_to order by day limit 1)),
    'new_accounts', (select count(*) from public.accounts
                     where not is_super_admin and (created_at at time zone 'Africa/Cairo')::date between p_from and p_to)
  );
end;
$$;

revoke all on function public.admin_overview_numbers(date, date) from public;
grant execute on function public.admin_overview_numbers(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Needs attention cards.
-- ---------------------------------------------------------------------------
create or replace function public.admin_attention()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_slides int := coalesce((select (value #>> '{}')::int from public.site_settings where key = 'spotlight_slides'), 5);
begin
  if not private.is_super_admin() then
    return null;
  end if;

  return jsonb_build_object(
    'queue', jsonb_build_array(
      (select jsonb_build_object('type', 'claims', 'count', count(*), 'oldest', min(created_at))
         from public.access_requests where type = 'claim' and status = 'pending'),
      (select jsonb_build_object('type', 'profiles', 'count', count(*), 'oldest', min(created_at))
         from (select created_at from public.comedians where status = 'pending'
               union all select created_at from public.comedy_groups where status = 'pending') p),
      (select jsonb_build_object('type', 'shows', 'count', count(*), 'oldest', min(created_at))
         from public.shows where status = 'pending'),
      (select jsonb_build_object('type', 'venues', 'count', count(*), 'oldest', null)
         from public.venues where status = 'pending'),
      (select jsonb_build_object('type', 'names', 'count', count(*), 'oldest', min(created_at))
         from public.profile_name_changes where status = 'pending')
    ),
    -- Shows in the next 7 days with no ticket link (free entry shows don't need one).
    'no_ticket', (select jsonb_build_object(
       'count', count(*),
       'items', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'starts_at', x.starts_at) order by x.starts_at)
                         filter (where x.n <= 3), '[]'::jsonb))
       from (select id, title, starts_at, row_number() over (order by starts_at) as n
             from public.shows
             where status in ('published', 'sold_out') and ticket_url is null and not coalesce(free_entry, false)
               and starts_at between now() and now() + interval '7 days') x),
    -- Upcoming shows with no poster of their own and none from their tour.
    'no_poster', (select jsonb_build_object(
       'count', count(*),
       'items', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'starts_at', x.starts_at) order by x.starts_at)
                         filter (where x.n <= 3), '[]'::jsonb))
       from (select s.id, s.title, s.starts_at, row_number() over (order by s.starts_at) as n
             from public.shows s
             left join public.tours t on t.id = s.tour_id
             where s.status in ('published', 'sold_out') and s.starts_at >= now()
               and s.poster_url is null and s.poster_tall_url is null
               and t.poster_url is null and t.poster_tall_url is null) x),
    'spotlight_slides', v_slides,
    'spotlight_live', (select count(*) from (
       select 1 from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
       where now() between sp.starts_at and sp.ends_at and not sp.is_hidden
         and s.starts_at > now() and s.status = 'published'
       limit v_slides) l),
    'spotlight_ending', coalesce((
       select jsonb_agg(jsonb_build_object('title', s.title, 'ends_at', sp.ends_at) order by sp.ends_at)
       from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
       where now() between sp.starts_at and sp.ends_at and not sp.is_hidden
         and sp.ends_at < now() + interval '3 days'
         and s.starts_at > now() and s.status = 'published'), '[]'::jsonb),
    'messages', (select jsonb_build_object(
       'count', count(*),
       'items', coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'topic', x.topic, 'created_at', x.created_at) order by x.created_at desc)
                         filter (where x.n <= 3), '[]'::jsonb))
       from (select name, topic, created_at, row_number() over (order by created_at desc) as n
             from public.contact_messages where status = 'new') x),
    -- Comedians Dina added who have upcoming shows but no Manager yet.
    'no_manager', (select jsonb_build_object(
       'count', count(*),
       'items', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'slug', x.slug) order by x.name)
                         filter (where x.n <= 6), '[]'::jsonb))
       from (select c.id, c.name, c.slug, row_number() over (order by c.name) as n
             from public.comedians c
             where c.seeded and c.status = 'published'
               and not exists (select 1 from public.profile_access pa
                               where pa.comedian_id = c.id and pa.status = 'active' and pa.role = 'manager')
               and exists (select 1 from public.show_performers sp join public.shows s on s.id = sp.show_id
                           where sp.comedian_id = c.id and s.starts_at >= now() and s.status in ('published', 'sold_out'))) x),
    'errors', (select jsonb_build_object('count', count(*), 'times', coalesce(sum(times), 0))
               from public.site_errors where last_seen_at >= now() - interval '7 days'),
    -- Published tours with no dates still to come.
    'tours_done', (select jsonb_build_object(
       'count', count(*),
       'items', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'last', x.last) order by x.name)
                         filter (where x.n <= 3), '[]'::jsonb))
       from (select t.id, t.name,
                    (select max(s.starts_at) from public.shows s where s.tour_id = t.id) as last,
                    row_number() over (order by t.name) as n
             from public.tours t
             where t.status = 'published'
               and not exists (select 1 from public.shows s where s.tour_id = t.id and s.starts_at >= now()
                               and s.status in ('published', 'sold_out'))) x),
    'instagram', (select jsonb_build_object('ok', ok, 'checked_at', checked_at, 'message', message, 'token_ends', token_ends)
                  from public.instagram_status where id = 1)
  );
end;
$$;

revoke all on function public.admin_attention() from public;
grant execute on function public.admin_attention() to authenticated;
