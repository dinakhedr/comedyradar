-- Favourite groups and venues (Dina, 2026-12-21), next to favourite comedians.
-- Same rules as public.favourites: each member sees and changes only their own list,
-- only published groups / venues can be saved, deleting an account deletes its rows.

create table if not exists public.favourite_groups (
  account_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  group_id uuid not null references public.comedy_groups(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, group_id)
);
create index if not exists favourite_groups_group_idx on public.favourite_groups (group_id);

create table if not exists public.favourite_venues (
  account_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, venue_id)
);
create index if not exists favourite_venues_venue_idx on public.favourite_venues (venue_id);

alter table public.favourite_groups enable row level security;
alter table public.favourite_venues enable row level security;

revoke all on public.favourite_groups from public, anon;
revoke all on public.favourite_venues from public, anon;
grant select, insert, delete on public.favourite_groups to authenticated;
grant select, insert, delete on public.favourite_venues to authenticated;

drop policy if exists favourite_groups_select_own on public.favourite_groups;
create policy favourite_groups_select_own on public.favourite_groups
  for select to authenticated
  using (account_id = (select auth.uid()));

drop policy if exists favourite_groups_insert_own on public.favourite_groups;
create policy favourite_groups_insert_own on public.favourite_groups
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and exists (select 1 from public.comedy_groups g where g.id = group_id and g.status = 'published')
  );

drop policy if exists favourite_groups_delete_own on public.favourite_groups;
create policy favourite_groups_delete_own on public.favourite_groups
  for delete to authenticated
  using (account_id = (select auth.uid()));

drop policy if exists favourite_venues_select_own on public.favourite_venues;
create policy favourite_venues_select_own on public.favourite_venues
  for select to authenticated
  using (account_id = (select auth.uid()));

drop policy if exists favourite_venues_insert_own on public.favourite_venues;
create policy favourite_venues_insert_own on public.favourite_venues
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and exists (select 1 from public.venues v where v.id = venue_id and v.status = 'published')
  );

drop policy if exists favourite_venues_delete_own on public.favourite_venues;
create policy favourite_venues_delete_own on public.favourite_venues
  for delete to authenticated
  using (account_id = (select auth.uid()));
