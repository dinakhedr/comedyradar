-- Visitor insights, part 4: top lists for the super admin Insights tab, from
-- the daily totals (page_stats) between two Cairo days, plus unique people per
-- page from visits (since 6 Dec 2026). Returns null unless the caller is the
-- super admin. Ten rows per list, most viewed first.
create or replace function public.admin_insights_top(p_from date, p_to date)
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
  return (
    with ps as (
      select entity_id, kind, sum(count)::int as n
      from public.page_stats
      where day between p_from and p_to and kind in ('comedian_view', 'group_view', 'show_view', 'tour_view', 'ticket_click')
      group by entity_id, kind
    ),
    ppl as (
      select entity_id, count(distinct (day, visitor))::int as people
      from public.visits
      where day between p_from and p_to and visitor is not null and kind <> 'ticket_click'
      group by entity_id
    ),
    shows as (
      select s.id, s.title, s.slug, s.starts_at,
             coalesce(v.n, 0) as views, coalesce(c.n, 0) as clicks, coalesce(p.people, 0) as people
      from public.shows s
      left join ps v on v.entity_id = s.id and v.kind = 'show_view'
      left join ps c on c.entity_id = s.id and c.kind = 'ticket_click'
      left join ppl p on p.entity_id = s.id
      where coalesce(v.n, 0) + coalesce(c.n, 0) > 0
    )
    select jsonb_build_object(
      'comedians', coalesce((
        select jsonb_agg(jsonb_build_object('name', t.name, 'slug', t.slug, 'views', t.n, 'people', t.people) order by t.n desc, t.name)
        from (select c.name, c.slug, ps.n, coalesce(p.people, 0) as people
              from ps join public.comedians c on c.id = ps.entity_id
              left join ppl p on p.entity_id = ps.entity_id
              where ps.kind = 'comedian_view' order by ps.n desc, c.name limit 10) t), '[]'::jsonb),
      'groups', coalesce((
        select jsonb_agg(jsonb_build_object('name', t.name, 'slug', t.slug, 'club', t.is_club, 'views', t.n, 'people', t.people) order by t.n desc, t.name)
        from (select g.name, g.slug, g.is_club, ps.n, coalesce(p.people, 0) as people
              from ps join public.comedy_groups g on g.id = ps.entity_id
              left join ppl p on p.entity_id = ps.entity_id
              where ps.kind = 'group_view' order by ps.n desc, g.name limit 10) t), '[]'::jsonb),
      'tours', coalesce((
        select jsonb_agg(jsonb_build_object('name', t.name, 'slug', t.slug, 'views', t.n, 'people', t.people) order by t.n desc, t.name)
        from (select tr.name, tr.slug, ps.n, coalesce(p.people, 0) as people
              from ps join public.tours tr on tr.id = ps.entity_id
              left join ppl p on p.entity_id = ps.entity_id
              where ps.kind = 'tour_view' order by ps.n desc, tr.name limit 10) t), '[]'::jsonb),
      'shows', coalesce((
        select jsonb_agg(jsonb_build_object('title', t.title, 'slug', t.slug, 'starts_at', t.starts_at,
                                            'views', t.views, 'people', t.people, 'clicks', t.clicks) order by t.views desc, t.clicks desc)
        from (select * from shows order by views desc, clicks desc limit 10) t), '[]'::jsonb),
      'clicks', coalesce((
        select jsonb_agg(jsonb_build_object('title', t.title, 'slug', t.slug, 'starts_at', t.starts_at,
                                            'views', t.views, 'people', t.people, 'clicks', t.clicks) order by t.clicks desc, t.views desc)
        from (select * from shows where clicks > 0 order by clicks desc, views desc limit 10) t), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.admin_insights_top(date, date) from public;
grant execute on function public.admin_insights_top(date, date) to authenticated;
