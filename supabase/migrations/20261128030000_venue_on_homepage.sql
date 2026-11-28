-- "Show on homepage" flag for venues (Dina, 2026-11-28).
-- The homepage "Venues" section lists only venues with the flag on.
-- Every venue starts with the flag on, so nothing disappears from the homepage.
-- Only the super admin turns it off (house icon in Admin > Venues). Off venues still show on /venues.

alter table public.venues add column if not exists on_homepage boolean not null default true;

-- Only the super admin updates venues (RLS), but accounts could once suggest venues:
-- a new venue from anyone else always starts on.
create or replace function private.guard_venue_homepage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    new.on_homepage := true;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_venue_homepage on public.venues;
create trigger guard_venue_homepage before insert on public.venues
  for each row execute function private.guard_venue_homepage();

-- House icon: turn one venue on or off. Returns the number of venues changed (0 or 1).
create or replace function public.admin_set_venue_homepage(p_id uuid, p_on boolean)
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
  update public.venues set on_homepage = p_on where id = p_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.admin_set_venue_homepage(uuid, boolean) from public, anon;
grant execute on function public.admin_set_venue_homepage(uuid, boolean) to authenticated;

-- Admin Venues list: same as before, plus on_homepage.
create or replace function public.admin_venues(p_q text, p_status text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when not private.is_super_admin() then null else coalesce((
    select jsonb_agg(r order by r.status <> 'pending', r.country_code <> 'EG', lower(r.city), lower(r.name))
    from (
      select v.id, v.name, v.name_ar, v.slug, v.status::text as status, v.city_id, c.name as city,
             co.code as country_code, co.name as country_name,
             v.address, v.map_url, v.website, v.instagram_url, v.facebook_url, v.area, v.logo_url, v.on_homepage,
             (select count(*) from public.shows s where s.venue_id = v.id and s.starts_at >= now()
                and s.status in ('published', 'sold_out')) as upcoming,
             coalesce(a.display_name, u.email) as added_by
      from public.venues v
      join public.cities c on c.id = v.city_id
      join public.countries co on co.id = c.country_id
      left join public.accounts a on a.id = v.created_by
      left join auth.users u on u.id = v.created_by
      where (coalesce(p_status, '') = '' or v.status::text = p_status)
        and (nullif(btrim(coalesce(p_q, '')), '') is null or v.name ilike '%' || btrim(p_q) || '%'
             or coalesce(v.name_ar, '') ilike '%' || btrim(p_q) || '%' or c.name ilike '%' || btrim(p_q) || '%')
      limit 300
    ) r
  ), '[]'::jsonb) end;
$$;
