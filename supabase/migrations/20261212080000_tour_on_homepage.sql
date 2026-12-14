-- "Show on homepage" flag for tours (Dina, 2026-12-12).
-- The homepage "On tour" section lists only tours with the flag on, up to the
-- number in Admin > Settings > Homepage (tours_count, unchanged).
-- Every tour starts with the flag on, existing and new, so On tour looks the same
-- until the super admin switches a tour off with the house icon in
-- Admin > Shows and tours > Tours. A tour still drops off by itself once all its
-- dates are past (v_tours keeps only tours with an upcoming date).

alter table public.tours add column if not exists on_homepage boolean not null default true;

-- Creators cannot change the flag: a new tour always starts on, an edit keeps the old value.
create or replace function private.guard_tour_homepage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.on_homepage := true;
    else
      new.on_homepage := old.on_homepage;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_tour_homepage on public.tours;
create trigger guard_tour_homepage before insert or update on public.tours
  for each row execute function private.guard_tour_homepage();

-- House icon: turn one tour on or off. Returns the number of tours changed (0 or 1).
create or replace function public.admin_set_tour_homepage(p_id uuid, p_on boolean)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  if not private.is_super_admin() or p_on is null then
    return 0;
  end if;
  update public.tours set on_homepage = p_on where id = p_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.admin_set_tour_homepage(uuid, boolean) from public, anon;
grant execute on function public.admin_set_tour_homepage(uuid, boolean) to authenticated;

-- Public list of tours: same as before (20261208010000), plus on_homepage at the end.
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
  coalesce(g.is_organiser, false) as owner_is_organiser,
  t.on_homepage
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
