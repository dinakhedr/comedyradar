-- Tall poster in show lists (Dina, 2026-12-17).
-- Phone list rows (calendar day list, homepage Coming up list, Shows list) now show the
-- tall poster (896 x 1200, 3:4) instead of cutting the wide one into a square.
-- Adds poster_tall_url as the LAST column of v_upcoming_shows and v_public_shows.
-- Same rule as poster_url: the show's own posters if it has any, otherwise its tour's;
-- the tall one, or the wide one when there is no tall one.
-- Only adds a column: nothing else in the views changes. v_spotlight is re-created so its u.*
-- picks up the new column (the Spotlight reads the same show columns).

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
  s.booking_calls,
  case when s.poster_url is not null or s.poster_tall_url is not null
       then coalesce(s.poster_tall_url, s.poster_url)
       else coalesce(t.poster_tall_url, t.poster_url) end as poster_tall_url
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
  s.booking_calls,
  case when s.poster_url is not null or s.poster_tall_url is not null
       then coalesce(s.poster_tall_url, s.poster_url)
       else coalesce(t.poster_tall_url, t.poster_url) end as poster_tall_url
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
