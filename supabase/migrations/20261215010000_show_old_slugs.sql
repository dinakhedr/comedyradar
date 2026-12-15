-- Show page links can be edited (Dina, 2026-12-15). When a show's web address
-- (/shows/[slug]) changes, the old one keeps working: it is kept in
-- show_old_slugs and the show page sends visitors on to the new one.

create table if not exists public.show_old_slugs (
  slug text primary key,
  show_id uuid not null references public.shows (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists show_old_slugs_show_idx on public.show_old_slugs (show_id);

alter table public.show_old_slugs enable row level security;

-- Anyone may look up an old address, but only for a show they can already see.
drop policy if exists "old show addresses follow the show" on public.show_old_slugs;
create policy "old show addresses follow the show" on public.show_old_slugs
  for select to anon, authenticated
  using (exists (select 1 from public.shows s where s.id = show_id));

revoke all on public.show_old_slugs from anon, authenticated;
grant select on public.show_old_slugs to anon, authenticated;

-- Before a show's link is changed: remember the old one.
create or replace function private.show_slug_remember_old()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.slug is distinct from old.slug then
    insert into public.show_old_slugs (slug, show_id)
    values (old.slug, new.id)
    on conflict (slug) do update set show_id = excluded.show_id, created_at = now();
    -- Changed back to an earlier link: that address is live again.
    delete from public.show_old_slugs where slug = new.slug;
  end if;
  return new;
end;
$$;

drop trigger if exists shows_slug_remember_old on public.shows;
create trigger shows_slug_remember_old
  before update of slug on public.shows
  for each row execute function private.show_slug_remember_old();

-- A new show that takes an address once used by another show wins it.
create or replace function private.show_slug_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.show_old_slugs where slug = new.slug;
  return new;
end;
$$;

drop trigger if exists shows_slug_claim on public.shows;
create trigger shows_slug_claim
  after insert on public.shows
  for each row execute function private.show_slug_claim();

revoke all on function private.show_slug_remember_old() from public;
revoke all on function private.show_slug_claim() from public;
