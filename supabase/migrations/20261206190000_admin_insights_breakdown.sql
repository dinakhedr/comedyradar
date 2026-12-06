-- Visitor insights, part 3: where visitors come from, where they are and what
-- device they use, for the super admin Insights tab. Counts page views (not
-- ticket clicks) saved in visits between two Cairo days, plus the ticket
-- clicks that came from each source. Returns null unless the caller is the
-- super admin. Cities with fewer than 3 views are grouped as "Other".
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
  return (
    with v as (
      select kind, source, device, country, city
      from public.visits
      where day between p_from and p_to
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
    )
  );
end;
$$;

revoke all on function public.admin_insights_breakdown(date, date) from public;
grant execute on function public.admin_insights_breakdown(date, date) to authenticated;
