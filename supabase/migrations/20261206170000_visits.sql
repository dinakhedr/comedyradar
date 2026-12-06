-- Visitor insights, part 1: one row per page view or "Get tickets" click with
-- country, city, source and device. No IP address, name or contact detail is
-- ever stored. Unique people are counted with a visitor code that is a hash of
-- the IP + browser mixed with a random salt that changes every Cairo day; old
-- salts are deleted, so a code can never be turned back into an IP.

create table public.visits (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  day date not null default (now() at time zone 'Africa/Cairo')::date,
  kind text not null check (kind in ('comedian_view', 'group_view', 'show_view', 'tour_view', 'ticket_click')),
  entity_id uuid not null,
  visitor text check (visitor ~ '^[0-9a-f]{16}$'),
  country text check (country ~ '^[A-Z]{2}$'),
  city text check (char_length(city) <= 80),
  source text not null default 'direct' check (source in (
    'instagram', 'facebook', 'google', 'whatsapp', 'tiktok', 'youtube', 'x',
    'other_search', 'comedy_radar', 'other_site', 'direct')),
  device text not null default 'computer' check (device in ('phone', 'tablet', 'computer'))
);
create index visits_day_idx on public.visits (day);
create index visits_entity_day_idx on public.visits (entity_id, day);

alter table public.visits enable row level security;
-- No policies: written only by record_visit(), read later by super admin functions.
revoke all on public.visits from anon, authenticated;

-- One random salt per Cairo day. Only today's salt is kept.
create table private.visit_salts (
  day date primary key,
  salt text not null
);
alter table private.visit_salts enable row level security;
revoke all on private.visit_salts from public, anon, authenticated;

create or replace function public.record_visit(
  p_kind text,
  p_id uuid,
  p_ip text,
  p_browser text,
  p_country text,
  p_city text,
  p_source text,
  p_device text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Africa/Cairo')::date;
  v_salt text;
  v_visitor text;
begin
  if p_id is null or p_kind not in ('comedian_view', 'group_view', 'show_view', 'tour_view', 'ticket_click') then
    return;
  end if;
  if not (
    (p_kind = 'comedian_view' and exists (select 1 from public.comedians where id = p_id and status = 'published'))
    or (p_kind = 'group_view' and exists (select 1 from public.comedy_groups where id = p_id and status = 'published'))
    or (p_kind = 'tour_view' and exists (select 1 from public.tours where id = p_id and status = 'published'))
    or (p_kind in ('show_view', 'ticket_click')
        and exists (select 1 from public.shows where id = p_id and status in ('published', 'sold_out', 'cancelled')))
  ) then
    return;
  end if;

  if coalesce(p_ip, '') <> '' then
    insert into private.visit_salts (day, salt)
    values (v_day, gen_random_uuid()::text || gen_random_uuid()::text)
    on conflict (day) do nothing;
    delete from private.visit_salts where day < v_day;
    select salt into v_salt from private.visit_salts where day = v_day;
    v_visitor := left(encode(sha256(convert_to(
      v_salt || '|' || left(p_ip, 64) || '|' || left(coalesce(p_browser, ''), 300), 'UTF8')), 'hex'), 16);
  end if;

  insert into public.visits (kind, entity_id, visitor, country, city, source, device)
  values (
    p_kind,
    p_id,
    v_visitor,
    case when upper(p_country) ~ '^[A-Z]{2}$' then upper(p_country) end,
    nullif(left(btrim(p_city), 80), ''),
    case when p_source in ('instagram', 'facebook', 'google', 'whatsapp', 'tiktok', 'youtube', 'x',
                           'other_search', 'comedy_radar', 'other_site', 'direct') then p_source else 'direct' end,
    case when p_device in ('phone', 'tablet', 'computer') then p_device else 'computer' end
  );
end;
$$;

revoke all on function public.record_visit(text, uuid, text, text, text, text, text, text) from public;
grant execute on function public.record_visit(text, uuid, text, text, text, text, text, text) to anon, authenticated;
