-- Visitor insights, part 2: daily numbers for the super admin Insights tab.
-- One row per Cairo day between p_from and p_to (days with nothing are left
-- out; the website fills them with zeros). Returns null unless the caller is
-- the super admin.
--   views       page views (comedian, group, show and tour pages), from page_stats
--   show_views  show page views only (for the click rate)
--   clicks      "Get tickets" clicks, from page_stats
--   people      unique visitors that day, from visits (since 6 Dec 2026)
--   shows       live shows starting that day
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
  return coalesce((
    with s as (
      select day,
             sum(count) filter (where kind like '%\_view')::int as views,
             sum(count) filter (where kind = 'show_view')::int as show_views,
             sum(count) filter (where kind = 'ticket_click')::int as clicks
      from public.page_stats
      where day between p_from and p_to
      group by day
    ),
    v as (
      select day, count(distinct visitor)::int as people
      from public.visits
      where day between p_from and p_to and visitor is not null
      group by day
    ),
    sh as (
      select (starts_at at time zone 'Africa/Cairo')::date as day, count(*)::int as shows
      from public.shows
      where status in ('published', 'sold_out')
        and (starts_at at time zone 'Africa/Cairo')::date between p_from and p_to
      group by 1
    ),
    days as (
      select day from s union select day from v union select day from sh
    )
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
end;
$$;

revoke all on function public.admin_insights_daily(date, date) from public;
grant execute on function public.admin_insights_daily(date, date) to authenticated;
