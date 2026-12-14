-- Past shows on the public site (Dina, 2026-12-09).
-- v_public_shows = every published or sold-out show, past and upcoming, with exactly the
-- same columns as v_upcoming_shows. The site reads past shows from it (starts_at < now)
-- for the All shows "Past shows" switch, the calendar's past days and earlier months,
-- the homepage "Past shows" pill and the comedian, group and venue pages.
-- v_upcoming_shows is not changed. When a column is added to v_upcoming_shows, add it here too.
-- security_invoker: the RLS policies of shows (published and sold out are public) still apply.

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
  coalesce(h.is_organiser, false) as headliner_is_organiser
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

