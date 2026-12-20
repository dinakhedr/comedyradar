-- Favourite comedians (Dina, 2026-12-20; mockups on the "Favourite comedians" canvas page).
-- A signed-in member taps the pink heart on a comedian page or card to save the comedian.
-- The heart in the top bar opens My account > Favourites.
-- Each member sees and changes only their own list. Nobody else (not even comedians) can
-- read who saved whom. Deleting an account deletes its favourites (cascade).

create table if not exists public.favourites (
  account_id uuid not null default auth.uid() references public.accounts(id) on delete cascade,
  comedian_id uuid not null references public.comedians(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (account_id, comedian_id)
);

create index if not exists favourites_comedian_idx on public.favourites (comedian_id);

alter table public.favourites enable row level security;

revoke all on public.favourites from public, anon;
grant select, insert, delete on public.favourites to authenticated;

drop policy if exists favourites_select_own on public.favourites;
create policy favourites_select_own on public.favourites
  for select to authenticated
  using (account_id = (select auth.uid()));

-- Only published comedians can be saved.
drop policy if exists favourites_insert_own on public.favourites;
create policy favourites_insert_own on public.favourites
  for insert to authenticated
  with check (
    account_id = (select auth.uid())
    and exists (select 1 from public.comedians c where c.id = comedian_id and c.status = 'published')
  );

drop policy if exists favourites_delete_own on public.favourites;
create policy favourites_delete_own on public.favourites
  for delete to authenticated
  using (account_id = (select auth.uid()));
