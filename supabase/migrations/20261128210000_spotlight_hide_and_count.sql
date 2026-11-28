-- Comedy Radar: Spotlight placements can be hidden, and the Spotlight count
-- goes up to 10 (admin Settings > Homepage).
--
-- 1. spotlight_placements.is_hidden: a hidden placement stays in the admin
--    list but never shows on the homepage. admin_set_placement_hidden switches it.
-- 2. spotlight_slides (how many placements the homepage carousel shows) now
--    allows 1 to 10 (was 1 to 5) and is saved from Settings > Homepage
--    through admin_save_setting. The Spotlight page still saves it too.
-- 3. Preferred slide allows 1 to 10.
-- 4. The admin Overview "Spotlight right now" follows the count and skips
--    hidden placements.

alter table public.spotlight_placements
  add column if not exists is_hidden boolean not null default false;

alter table public.spotlight_placements drop constraint if exists spotlight_placements_preferred_slide_check;
alter table public.spotlight_placements
  add constraint spotlight_placements_preferred_slide_check check (preferred_slide between 1 and 10);

-- Visitors only see active placements that are not hidden.
drop policy if exists "Anyone can read active spotlight placements" on public.spotlight_placements;
create policy "Anyone can read active spotlight placements" on public.spotlight_placements
  for select to anon, authenticated
  using (now() between starts_at and ends_at and not is_hidden);

create or replace view public.v_spotlight
with (security_invoker = true)
as
select
  sp.id as placement_id,
  sp.priority,
  sp.preferred_slide,
  sp.is_paid,
  sp.starts_at as placement_starts_at,
  sp.ends_at   as placement_ends_at,
  u.*
from public.spotlight_placements sp
join public.v_upcoming_shows u on u.id = sp.show_id
where now() between sp.starts_at and sp.ends_at
  and u.starts_at > now()
  and not sp.is_hidden
order by sp.priority desc, u.starts_at;

grant select on public.v_spotlight to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- The Spotlight page. live = visible placements showing now, in carousel order.
-- Hidden placements stay in "placements" with is_hidden = true.
-- ---------------------------------------------------------------------------
create or replace function public.admin_spotlight()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with p as (
    select sp.*, s.title, s.slug, s.starts_at as show_at, s.status::text as show_status, c.name as city,
           case when now() between sp.starts_at and sp.ends_at and s.starts_at > now() and s.status = 'published' then 'live'
                when sp.starts_at > now() and sp.ends_at > now() then 'scheduled'
                else 'ended' end as state
    from public.spotlight_placements sp
    join public.shows s on s.id = sp.show_id
    join public.cities c on c.id = s.city_id
  )
  select case when not private.is_super_admin() then null else jsonb_build_object(
    'stats', jsonb_build_object(
      'live', (select count(*) from p where state = 'live' and not is_hidden),
      'scheduled', (select count(*) from p where state = 'scheduled'),
      'views', (select coalesce(sum(impressions), 0) from p where ends_at >= now() - interval '30 days'),
      'clicks', (select coalesce(sum(clicks), 0) from p where ends_at >= now() - interval '30 days'),
      'revenue', (select coalesce(sum(amount), 0) from p where is_paid and currency = 'EGP')),
    'live', coalesce((select jsonb_agg(to_jsonb(p) order by p.priority desc, p.show_at) from p where state = 'live' and not is_hidden), '[]'::jsonb),
    'placements', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.state <> 'live', x.state <> 'scheduled', x.starts_at desc)
      from (select * from p order by (state = 'ended'), starts_at desc limit 200) x), '[]'::jsonb),
    'settings', jsonb_build_object(
      'slides', coalesce((select (value #>> '{}')::int from public.site_settings where key = 'spotlight_slides'), 5),
      'seconds', coalesce((select (value #>> '{}')::int from public.site_settings where key = 'spotlight_autoadvance_s'), 6))
  ) end;
$$;

-- Hide or show a placement on the homepage. Returns 'ok', 'not_found' or 'forbidden'.
create or replace function public.admin_set_placement_hidden(p_id uuid, p_hidden boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  update public.spotlight_placements set is_hidden = coalesce(p_hidden, false) where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

revoke all on function public.admin_set_placement_hidden(uuid, boolean) from public;
grant execute on function public.admin_set_placement_hidden(uuid, boolean) to authenticated;

-- Add or change a placement (preferred slide now 1 to 10). Otherwise unchanged.
create or replace function public.admin_save_placement(
  p_id uuid, p_show_id uuid, p_starts_at timestamptz, p_ends_at timestamptz, p_priority int,
  p_preferred_slide int, p_is_paid boolean, p_amount numeric, p_currency text, p_client text, p_notes text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_show_at timestamptz;
  v_start timestamptz := coalesce(p_starts_at, now());
  v_end timestamptz;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  select starts_at into v_show_at from public.shows where id = p_show_id and status = 'published';
  if v_show_at is null then
    return 'not_found';
  end if;
  v_end := least(coalesce(p_ends_at, v_show_at), v_show_at);
  if v_end <= v_start or v_show_at <= now() then
    return 'bad_dates';
  end if;

  if p_id is null then
    insert into public.spotlight_placements (show_id, starts_at, ends_at, priority, preferred_slide, is_paid, amount, currency, client_name, notes)
    values (p_show_id, v_start, v_end, coalesce(p_priority, 0),
            case when p_preferred_slide between 1 and 10 then p_preferred_slide end,
            coalesce(p_is_paid, false), case when p_is_paid then p_amount end,
            coalesce(nullif(btrim(p_currency), ''), 'EGP'),
            nullif(btrim(coalesce(p_client, '')), ''), nullif(btrim(coalesce(p_notes, '')), ''));
  else
    update public.spotlight_placements
    set show_id = p_show_id, starts_at = v_start, ends_at = v_end, priority = coalesce(p_priority, 0),
        preferred_slide = case when p_preferred_slide between 1 and 10 then p_preferred_slide end,
        is_paid = coalesce(p_is_paid, false), amount = case when p_is_paid then p_amount end,
        currency = coalesce(nullif(btrim(p_currency), ''), 'EGP'),
        client_name = nullif(btrim(coalesce(p_client, '')), ''), notes = nullif(btrim(coalesce(p_notes, '')), '')
    where id = p_id;
    if not found then
      return 'not_found';
    end if;
  end if;
  return 'ok';
end;
$$;

-- Move a live, visible slide one place earlier ('up') or later ('down').
create or replace function public.admin_move_placement(p_id uuid, p_dir text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_i int;
  v_j int;
  v_tmp uuid;
  v_n int;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  select array_agg(sp.id order by sp.priority desc, s.starts_at) into v_ids
  from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
  where now() between sp.starts_at and sp.ends_at and s.starts_at > now() and s.status = 'published'
    and not sp.is_hidden;
  v_i := array_position(v_ids, p_id);
  if v_i is null then
    return 'not_found';
  end if;
  v_j := case when p_dir = 'up' then v_i - 1 when p_dir = 'down' then v_i + 1 end;
  v_n := array_length(v_ids, 1);
  if v_j is null or v_j < 1 or v_j > v_n then
    return 'ok';
  end if;
  v_tmp := v_ids[v_i];
  v_ids[v_i] := v_ids[v_j];
  v_ids[v_j] := v_tmp;
  update public.spotlight_placements sp
  set priority = (v_n - array_position(v_ids, sp.id) + 1) * 10
  where sp.id = any(v_ids);
  return 'ok';
end;
$$;

-- Carousel settings: number of slides (1 to 10) and auto-advance seconds (3 to 20).
create or replace function public.admin_spotlight_settings(p_slides int, p_seconds int)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  if p_slides not between 1 and 10 or p_seconds not between 3 and 20 then
    return 'bad_value';
  end if;
  insert into public.site_settings (key, value, updated_by, updated_at)
  values ('spotlight_slides', to_jsonb(p_slides), (select auth.uid()), now()),
         ('spotlight_autoadvance_s', to_jsonb(p_seconds), (select auth.uid()), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return 'ok';
end;
$$;

-- Settings > Homepage numbers, now with spotlight_slides (1 to 10).
-- Everything else in admin_save_setting is unchanged (keeps venues_count).
create or replace function public.admin_save_setting(p_key text, p_value jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_int int;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;

  if p_key in ('coming_up_count', 'track_count', 'tours_count', 'venues_count', 'spotlight_slides', 'new_signal_days') then
    if jsonb_typeof(p_value) <> 'number' then
      return 'bad_value';
    end if;
    v_int := (p_value #>> '{}')::numeric::int;
    if (p_key = 'coming_up_count' and v_int not between 4 and 24)
       or (p_key = 'track_count' and v_int not between 3 and 12)
       or (p_key = 'tours_count' and v_int not between 2 and 12)
       or (p_key = 'venues_count' and v_int not between 3 and 12)
       or (p_key = 'spotlight_slides' and v_int not between 1 and 10)
       or (p_key = 'new_signal_days' and v_int not between 1 and 30) then
      return 'bad_value';
    end if;
    p_value := to_jsonb(v_int);
  elsif p_key = 'default_city' then
    if jsonb_typeof(p_value) <> 'string'
       or not exists (select 1 from public.cities c join public.countries co on co.id = c.country_id
                      where c.slug = p_value #>> '{}' and co.code = 'EG') then
      return 'bad_value';
    end if;
  else
    return 'bad_value';
  end if;

  insert into public.site_settings (key, value, updated_by, updated_at)
  values (p_key, p_value, (select auth.uid()), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return 'ok';
end;
$$;

-- Admin Overview: "Spotlight right now" follows the Spotlight count and skips hidden
-- placements (same as the homepage). Everything else is unchanged.
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since date := (now() at time zone 'Africa/Cairo')::date - 29;
  v_slides int := coalesce((select (value #>> '{}')::int from public.site_settings where key = 'spotlight_slides'), 5);
begin
  if not private.is_super_admin() then
    return null;
  end if;

  return jsonb_build_object(
    'upcoming_shows', (select count(*) from public.shows where status in ('published', 'sold_out') and starts_at >= now()),
    'active_tours', (select count(*) from public.tours t where t.status = 'published'
                       and exists (select 1 from public.shows s where s.tour_id = t.id and s.starts_at >= now() and s.status in ('published', 'sold_out'))),
    'profiles', (select count(*) from public.comedians) + (select count(*) from public.comedy_groups),
    'profiles_verified', (select count(*) from public.comedians where verified) + (select count(*) from public.comedy_groups where verified),
    'profiles_no_admin',
      (select count(*) from public.comedians c where c.status = 'published' and not exists (
         select 1 from public.profile_access pa where pa.comedian_id = c.id and pa.status = 'active' and pa.role = 'admin'))
      + (select count(*) from public.comedy_groups g where g.status = 'published' and not exists (
         select 1 from public.profile_access pa where pa.group_id = g.id and pa.status = 'active' and pa.role = 'admin')),
    'creator_accounts', (select count(*) from public.accounts where not is_super_admin),
    'views_30', (select coalesce(sum(count), 0) from public.page_stats where day >= v_since and kind like '%\_view'),
    'clicks_30', (select coalesce(sum(count), 0) from public.page_stats where day >= v_since and kind = 'ticket_click'),
    'subscribers', (select count(*) from public.newsletter_subscribers),
    'spotlight_clicks_30', (select coalesce(sum(clicks), 0) from public.spotlight_placements where ends_at >= now() - interval '30 days'),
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
    'no_ticket_soon', coalesce((
      select jsonb_agg(jsonb_build_object('title', s.title, 'slug', s.slug, 'starts_at', s.starts_at) order by s.starts_at)
      from (select title, slug, starts_at from public.shows
            where status in ('published', 'sold_out') and ticket_url is null
              and starts_at between now() and now() + interval '7 days'
            order by starts_at limit 5) s), '[]'::jsonb),
    'no_ticket_soon_count', (select count(*) from public.shows where status in ('published', 'sold_out') and ticket_url is null
                               and starts_at between now() and now() + interval '7 days'),
    'seeded_no_admin', coalesce((
      select jsonb_agg(jsonb_build_object('name', c.name, 'slug', c.slug) order by c.name)
      from public.comedians c
      where c.seeded and c.status = 'published'
        and not exists (select 1 from public.profile_access pa where pa.comedian_id = c.id and pa.status = 'active' and pa.role = 'admin')
        and exists (select 1 from public.show_performers sp join public.shows s on s.id = sp.show_id
                    where sp.comedian_id = c.id and s.starts_at >= now() and s.status in ('published', 'sold_out'))), '[]'::jsonb),
    'spotlight_slides', v_slides,
    'spotlight_now', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'slug', x.slug, 'is_paid', x.is_paid, 'ends_at', x.ends_at) order by x.priority desc, x.show_at)
      from (select s.title, s.slug, sp.is_paid, sp.ends_at, sp.priority, s.starts_at as show_at
            from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
            where now() between sp.starts_at and sp.ends_at and not sp.is_hidden
              and s.starts_at > now() and s.status = 'published'
            order by sp.priority desc, s.starts_at limit v_slides) x), '[]'::jsonb),
    'recent_activity', coalesce((
      select jsonb_agg(jsonb_build_object('who', coalesce(a.display_name, 'System'), 'action', l.action, 'entity_type', l.entity_type, 'at', l.created_at) order by l.created_at desc)
      from (select * from public.activity_log order by created_at desc limit 8) l
      left join public.accounts a on a.id = l.account_id), '[]'::jsonb),
    'new_accounts_7', (select count(*) from public.accounts where created_at >= now() - interval '7 days'),
    'claims_approved_7', (select count(*) from public.access_requests where type = 'claim' and status = 'approved' and created_at >= now() - interval '7 days')
  );
end;
$$;
