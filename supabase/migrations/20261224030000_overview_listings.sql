-- Admin Overview: the listings cards follow the chosen dates too (Dina, 24 Dec 2026).
-- Safe to run before the new code is live: it only adds one function.
--
-- With dates: shows and tours that take place in them, and comedians, groups and venues added in them.
-- Without dates (both null) every count is the whole site. The "_total", "verified", "clubs", "organisers",
-- "cities" and "tours_active" numbers never depend on the dates.
create or replace function public.admin_overview_listings(p_from date default null, p_to date default null)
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
  if (p_from is null) <> (p_to is null) or p_to < p_from or p_to - p_from > 800 then
    return null;
  end if;

  return (
    with live_shows as (
      select s.tour_id, s.starts_at,
             p_from is null or (s.starts_at at time zone 'Africa/Cairo')::date between p_from and p_to as hit
      from public.shows s where s.status in ('published', 'sold_out')
    ),
    live_tours as (
      select p_from is null or exists (select 1 from live_shows s where s.tour_id = t.id and s.hit) as hit,
             exists (select 1 from live_shows s where s.tour_id = t.id and s.starts_at >= now()) as active
      from public.tours t where t.status = 'published'
    ),
    live_comedians as (
      select c.verified, p_from is null or (c.created_at at time zone 'Africa/Cairo')::date between p_from and p_to as hit
      from public.comedians c where c.status = 'published'
    ),
    live_groups as (
      select g.is_club, g.is_organiser, p_from is null or (g.created_at at time zone 'Africa/Cairo')::date between p_from and p_to as hit
      from public.comedy_groups g where g.status = 'published'
    ),
    -- Venues have no "created" date of their own; the activity log has it.
    live_venues as (
      select v.city_id, p_from is null or coalesce((l.first_at at time zone 'Africa/Cairo')::date between p_from and p_to, false) as hit
      from public.venues v
      left join (select entity_id, min(created_at) as first_at from public.activity_log
                 where entity_type = 'venue' and action = 'create' group by entity_id) l on l.entity_id = v.id
      where v.status = 'published'
    )
    select jsonb_build_object(
      'shows', (select count(*) from live_shows where hit),
      'shows_upcoming', (select count(*) from live_shows where hit and starts_at >= now()),
      'tours', (select count(*) from live_tours where hit),
      'tours_active', (select count(*) from live_tours where active),
      'comedians', (select count(*) from live_comedians where hit),
      'comedians_total', (select count(*) from live_comedians),
      'verified', (select count(*) from live_comedians where verified),
      'groups', (select count(*) from live_groups where hit),
      'groups_total', (select count(*) from live_groups),
      'clubs', (select count(*) from live_groups where is_club),
      'organisers', (select count(*) from live_groups where is_organiser),
      'venues', (select count(*) from live_venues where hit),
      'venues_total', (select count(*) from live_venues),
      'cities', (select count(distinct city_id) from live_venues)
    )
  );
end;
$$;
revoke all on function public.admin_overview_listings(date, date) from public;
grant execute on function public.admin_overview_listings(date, date) to authenticated;
