-- When a venue is renamed, its web address (/venues/[slug]) follows the new name.
-- The old address keeps working: it is kept in venue_old_slugs and the venue
-- page sends visitors on to the new one.

create table if not exists public.venue_old_slugs (
  slug text primary key,
  venue_id uuid not null references public.venues (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists venue_old_slugs_venue_idx on public.venue_old_slugs (venue_id);

alter table public.venue_old_slugs enable row level security;

-- Anyone may look up an old address, but only for a venue they can already see.
drop policy if exists "old venue addresses follow the venue" on public.venue_old_slugs;
create policy "old venue addresses follow the venue" on public.venue_old_slugs
  for select to anon, authenticated
  using (exists (select 1 from public.venues v where v.id = venue_id));

revoke all on public.venue_old_slugs from anon, authenticated;
grant select on public.venue_old_slugs to anon, authenticated;

-- "Lycée Voltaire" + "giza" → "lycee-voltaire-giza" (same rules as the site's slugify).
create or replace function private.venue_slug_base(p_name text, p_city_slug text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(btrim(left(btrim(regexp_replace(
           replace(lower(regexp_replace(normalize(coalesce(p_name, ''), NFKD), '[̀-ͯ]', '', 'g')), '&', ' and '),
           '[^a-z0-9]+', '-', 'g'), '-'), 60), '-'), ''), 'venue')
         || '-' || coalesce(nullif(p_city_slug, ''), 'city');
$$;

-- Before a venue's name (or city) is saved: give it an address that matches the
-- name, and remember the old one.
create or replace function private.venue_slug_follow_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_city text;
  v_base text;
  v_slug text;
  v_n int := 1;
begin
  select slug into v_city from public.cities where id = new.city_id;
  v_base := private.venue_slug_base(new.name, v_city);

  -- Already right ("base" or "base-2" …): nothing to do.
  if old.slug = v_base or old.slug ~ ('^' || v_base || '-[0-9]+$') then
    return new;
  end if;

  v_slug := v_base;
  while exists (select 1 from public.venues where slug = v_slug and id <> new.id)
        or exists (select 1 from public.venue_old_slugs where slug = v_slug and venue_id <> new.id) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.venue_old_slugs (slug, venue_id)
  values (old.slug, new.id)
  on conflict (slug) do update set venue_id = excluded.venue_id, created_at = now();
  -- Renamed back to an earlier name: that address is live again.
  delete from public.venue_old_slugs where slug = v_slug;

  new.slug := v_slug;
  return new;
end;
$$;

drop trigger if exists venues_slug_follow_name on public.venues;
create trigger venues_slug_follow_name
  before update of name, city_id on public.venues
  for each row execute function private.venue_slug_follow_name();

-- A brand-new venue that takes an address once used by another venue wins it.
create or replace function private.venue_slug_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.venue_old_slugs where slug = new.slug;
  return new;
end;
$$;

drop trigger if exists venues_slug_claim on public.venues;
create trigger venues_slug_claim
  after insert on public.venues
  for each row execute function private.venue_slug_claim();

revoke all on function private.venue_slug_follow_name() from public;
revoke all on function private.venue_slug_claim() from public;

-- Fix venues that were renamed before this change (their old address keeps working).
update public.venues v set name = v.name
  from public.cities c
 where c.id = v.city_id
   and v.slug <> private.venue_slug_base(v.name, c.slug)
   and v.slug !~ ('^' || private.venue_slug_base(v.name, c.slug) || '-[0-9]+$');
