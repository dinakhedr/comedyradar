-- Booking by phone (Dina, 2026-12-09).
-- Some shows take bookings by mobile number (WhatsApp and/or calls) instead of a ticket link.
-- 1. shows.booking_phone: the organiser's booking number in international form, digits only
--    (201012345678 = +20 10 1234 5678). booking_whatsapp / booking_calls say which buttons show.
--    A show has a ticket link OR a booking number, never both (a trigger clears the other one).
-- 2. Appends the three columns as the last columns of v_upcoming_shows and v_public_shows
--    (v_spotlight is re-created so its u.* picks them up).
-- 3. record_page_stat counts WhatsApp and Call taps as ticket clicks.
-- 4. Admin Overview "No ticket link" leaves out shows booked by phone.

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
alter table public.shows
  add column if not exists booking_phone text,
  add column if not exists booking_whatsapp boolean not null default true,
  add column if not exists booking_calls boolean not null default true;

alter table public.shows drop constraint if exists shows_booking_phone_check;
alter table public.shows add constraint shows_booking_phone_check
  check (booking_phone is null or (booking_phone ~ '^[1-9][0-9]{7,14}$' and (booking_whatsapp or booking_calls)));

-- One way to book: setting a ticket link clears the booking number, and setting a
-- booking number clears the ticket link (whichever was changed last wins). This also
-- covers the quick ticket-link box in Admin > Shows and bulk import.
create or replace function private.shows_one_booking_way()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.ticket_url is not null then
      new.booking_phone := null;
    end if;
  elsif new.ticket_url is not null and new.ticket_url is distinct from old.ticket_url then
    new.booking_phone := null;
  elsif new.booking_phone is not null and new.booking_phone is distinct from old.booking_phone then
    new.ticket_url := null;
  end if;
  return new;
end;
$$;

drop trigger if exists shows_one_booking_way on public.shows;
create trigger shows_one_booking_way
  before insert or update of ticket_url, booking_phone on public.shows
  for each row execute function private.shows_one_booking_way();

comment on column public.shows.booking_phone is
  'Booking number, digits with country code (201012345678). When set, the show is booked by WhatsApp and/or calls instead of a ticket link.';

-- ---------------------------------------------------------------------------
-- 2. Views
-- ---------------------------------------------------------------------------
create or replace view public.v_upcoming_shows
with (security_invoker = true)
as
select
  s.id,
  s.slug,
  s.title,
  s.starts_at,
  s.ends_at,
  s.status,
  s.zone,
  s.signal,
  case
    when s.signal = 'new'
     and s.created_at < now() - make_interval(days => coalesce(
           (select (st.value #>> '{}')::int from public.site_settings st where st.key = 'new_signal_days'), 7))
    then 'none'::public.show_signal
    else s.signal
  end as display_signal,
  s.ticket_url,
  case when s.poster_url is not null or s.poster_tall_url is not null
       then coalesce(s.poster_url, s.poster_tall_url)
       else coalesce(t.poster_url, t.poster_tall_url) end as poster_url,
  s.tour_id,
  s.created_at,
  c.id   as city_id,
  c.name as city_name,
  c.slug as city_slug,
  co.code as country_code,
  co.name as country_name,
  v.name as venue_name,
  v.slug as venue_slug,
  h.performer_type as headliner_type,
  h.performer_id   as headliner_id,
  h.name           as headliner_name,
  h.slug           as headliner_slug,
  h.photo_url      as headliner_photo_url,
  coalesce(p.comedian_ids, '{}') as comedian_ids,
  coalesce(p.group_ids, '{}')    as group_ids,
  coalesce(p.performer_count, 0) as performer_count,
  s.language,
  s.on_homepage,
  coalesce(h.is_club, false) as headliner_is_club,
  coalesce(p.lineup_names, '{}') as lineup_names,
  s.free_entry,
  s.equal_lineup,
  coalesce(h.is_organiser, false) as headliner_is_organiser,
  s.booking_phone,
  s.booking_whatsapp,
  s.booking_calls
from public.shows s
join public.cities c on c.id = s.city_id
join public.countries co on co.id = c.country_id
left join public.venues v on v.id = s.venue_id and v.status = 'published'
left join public.tours t on t.id = s.tour_id
left join lateral (
  select
    case when sp.group_id is not null then 'group' else 'comedian' end as performer_type,
    coalesce(g.id, cm.id) as performer_id,
    coalesce(g.name, cm.name) as name,
    coalesce(g.slug, cm.slug) as slug,
    coalesce(g.photo_url, cm.photo_url) as photo_url,
    g.is_club,
    g.is_organiser
  from public.show_performers sp
  left join public.comedy_groups g on g.id = sp.group_id and g.status = 'published'
  left join public.comedians cm on cm.id = sp.comedian_id and cm.status = 'published'
  where sp.show_id = s.id
    and sp.link_status = 'accepted'
    and coalesce(g.id, cm.id) is not null
  order by sp.billing_order, sp.id
  limit 1
) h on true
left join lateral (
  select
    array_agg(sp.comedian_id) filter (where sp.comedian_id is not null) as comedian_ids,
    array_agg(sp.group_id) filter (where sp.group_id is not null) as group_ids,
    count(*)::int as performer_count,
    array_agg(coalesce(g.name, cm.name) order by sp.billing_order, sp.id) as lineup_names
  from public.show_performers sp
  left join public.comedy_groups g on g.id = sp.group_id and g.status = 'published'
  left join public.comedians cm on cm.id = sp.comedian_id and cm.status = 'published'
  where sp.show_id = s.id
    and sp.link_status = 'accepted'
    and coalesce(g.id, cm.id) is not null
) p on true
where s.status in ('published', 'sold_out')
  and s.starts_at >= now()
order by s.starts_at;

grant select on public.v_upcoming_shows to anon, authenticated, service_role;

-- v_spotlight lists u.*: re-create it so it picks up the new columns.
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

create or replace view public.v_public_shows
with (security_invoker = true)
as
select
  s.id,
  s.slug,
  s.title,
  s.starts_at,
  s.ends_at,
  s.status,
  s.zone,
  s.signal,
  case
    when s.signal = 'new'
     and s.created_at < now() - make_interval(days => coalesce(
           (select (st.value #>> '{}')::int from public.site_settings st where st.key = 'new_signal_days'), 7))
    then 'none'::public.show_signal
    else s.signal
  end as display_signal,
  s.ticket_url,
  case when s.poster_url is not null or s.poster_tall_url is not null
       then coalesce(s.poster_url, s.poster_tall_url)
       else coalesce(t.poster_url, t.poster_tall_url) end as poster_url,
  s.tour_id,
  s.created_at,
  c.id   as city_id,
  c.name as city_name,
  c.slug as city_slug,
  co.code as country_code,
  co.name as country_name,
  v.name as venue_name,
  v.slug as venue_slug,
  h.performer_type as headliner_type,
  h.performer_id   as headliner_id,
  h.name           as headliner_name,
  h.slug           as headliner_slug,
  h.photo_url      as headliner_photo_url,
  coalesce(p.comedian_ids, '{}') as comedian_ids,
  coalesce(p.group_ids, '{}')    as group_ids,
  coalesce(p.performer_count, 0) as performer_count,
  s.language,
  s.on_homepage,
  coalesce(h.is_club, false) as headliner_is_club,
  coalesce(p.lineup_names, '{}') as lineup_names,
  s.free_entry,
  s.equal_lineup,
  coalesce(h.is_organiser, false) as headliner_is_organiser,
  s.booking_phone,
  s.booking_whatsapp,
  s.booking_calls
from public.shows s
join public.cities c on c.id = s.city_id
join public.countries co on co.id = c.country_id
left join public.venues v on v.id = s.venue_id and v.status = 'published'
left join public.tours t on t.id = s.tour_id
left join lateral (
  select
    case when sp.group_id is not null then 'group' else 'comedian' end as performer_type,
    coalesce(g.id, cm.id) as performer_id,
    coalesce(g.name, cm.name) as name,
    coalesce(g.slug, cm.slug) as slug,
    coalesce(g.photo_url, cm.photo_url) as photo_url,
    g.is_club,
    g.is_organiser
  from public.show_performers sp
  left join public.comedy_groups g on g.id = sp.group_id and g.status = 'published'
  left join public.comedians cm on cm.id = sp.comedian_id and cm.status = 'published'
  where sp.show_id = s.id
    and sp.link_status = 'accepted'
    and coalesce(g.id, cm.id) is not null
  order by sp.billing_order, sp.id
  limit 1
) h on true
left join lateral (
  select
    array_agg(sp.comedian_id) filter (where sp.comedian_id is not null) as comedian_ids,
    array_agg(sp.group_id) filter (where sp.group_id is not null) as group_ids,
    count(*)::int as performer_count,
    array_agg(coalesce(g.name, cm.name) order by sp.billing_order, sp.id) as lineup_names
  from public.show_performers sp
  left join public.comedy_groups g on g.id = sp.group_id and g.status = 'published'
  left join public.comedians cm on cm.id = sp.comedian_id and cm.status = 'published'
  where sp.show_id = s.id
    and sp.link_status = 'accepted'
    and coalesce(g.id, cm.id) is not null
) p on true
where s.status in ('published', 'sold_out')
order by s.starts_at;

grant select on public.v_public_shows to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Count taps on WhatsApp and Call like ticket clicks. They add to the show's
-- ticket clicks (page_stats 'ticket_click') and appear on Insights > Ticket clicks
-- by site as "WhatsApp bookings" and "Phone calls". Same function as before
-- (20261209000000_overview_upgrade.sql), with two new kinds.
-- ---------------------------------------------------------------------------
create or replace function public.record_page_stat(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_site text;
  v_placement uuid;
  v_kind text := p_kind;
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

  -- WhatsApp and Call taps only count for a show that takes bookings by phone.
  if p_kind in ('whatsapp_click', 'call_click') then
    if not exists (select 1 from public.shows
                   where id = p_id and status in ('published', 'sold_out') and booking_phone is not null) then
      return;
    end if;
    v_kind := 'ticket_click';
    v_site := case when p_kind = 'whatsapp_click' then 'WhatsApp bookings' else 'Phone calls' end;
  elsif not (
    (p_kind = 'comedian_view' and exists (select 1 from public.comedians where id = p_id and status = 'published'))
    or (p_kind = 'group_view' and exists (select 1 from public.comedy_groups where id = p_id and status = 'published'))
    or (p_kind = 'tour_view' and exists (select 1 from public.tours where id = p_id and status = 'published'))
    or (p_kind in ('show_view', 'ticket_click')
        and exists (select 1 from public.shows where id = p_id and status in ('published', 'sold_out', 'cancelled')))
  ) then
    return;
  end if;

  insert into public.page_stats (kind, entity_id, count)
  values (v_kind, p_id, 1)
  on conflict (entity_id, kind, day) do update set count = public.page_stats.count + 1;

  if v_kind = 'ticket_click' then
    if v_site is null then
      select private.ticket_site(s.ticket_url) into v_site from public.shows s where s.id = p_id;
    end if;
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
-- 4. Admin Overview > Needs attention: a show booked by phone has no ticket link on
-- purpose, so it is not listed under "No ticket link". Same function as in
-- 20261209000000_overview_upgrade.sql with that one condition added.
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
             where status in ('published', 'sold_out') and ticket_url is null and booking_phone is null
               and not coalesce(free_entry, false)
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
