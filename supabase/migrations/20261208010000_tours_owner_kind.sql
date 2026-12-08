-- Tour cards show the owner's kind: CLUB (teal) or ORGANISER (orange) instead of GROUP
-- (Dina, 2026-12-08). Appends owner_is_club and owner_is_organiser as the last columns of
-- v_tours. Nothing else changes.

create or replace view public.v_tours
with (security_invoker = true)
as
select
  t.id,
  t.slug,
  t.name,
  t.description,
  coalesce(t.poster_url, t.poster_tall_url) as poster_url,
  t.created_at,
  case when t.group_id is not null then 'group' else 'comedian' end as owner_type,
  coalesce(g.id, cm.id)               as owner_id,
  coalesce(g.name, cm.name)           as owner_name,
  coalesce(g.slug, cm.slug)           as owner_slug,
  coalesce(g.photo_url, cm.photo_url) as owner_photo_url,
  stats.first_show_at,
  stats.last_show_at,
  stats.next_show_at,
  stats.show_count,
  stats.upcoming_count,
  stats.country_count,
  stats.cities,
  next_city.city_name as next_city_name,
  coalesce(g.is_club, false)      as owner_is_club,
  coalesce(g.is_organiser, false) as owner_is_organiser
from public.tours t
left join public.comedy_groups g on g.id = t.group_id
left join public.comedians cm on cm.id = t.comedian_id
join lateral (
  select
    min(s.starts_at) as first_show_at,
    max(s.starts_at) as last_show_at,
    min(s.starts_at) filter (where s.starts_at >= now()) as next_show_at,
    count(*)::int as show_count,
    (count(*) filter (where s.starts_at >= now()))::int as upcoming_count,
    count(distinct c.country_id)::int as country_count,
    (
      select array_agg(x.name order by x.first_at)
      from (
        select c2.name, min(s2.starts_at) as first_at
        from public.shows s2
        join public.cities c2 on c2.id = s2.city_id
        where s2.tour_id = t.id and s2.status in ('published', 'sold_out')
        group by c2.name
      ) x
    ) as cities
  from public.shows s
  join public.cities c on c.id = s.city_id
  where s.tour_id = t.id and s.status in ('published', 'sold_out')
) stats on true
left join lateral (
  select c3.name as city_name
  from public.shows s3
  join public.cities c3 on c3.id = s3.city_id
  where s3.tour_id = t.id and s3.status in ('published', 'sold_out') and s3.starts_at >= now()
  order by s3.starts_at
  limit 1
) next_city on true
where t.status = 'published'
  and coalesce(g.status, cm.status) = 'published'
  and stats.upcoming_count > 0
;

grant select on public.v_tours to anon, authenticated, service_role;
