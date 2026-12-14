-- "Show on homepage" flag for comedians (Dina, 2026-12-12).
-- The homepage "Comedians to track" section lists only comedians with the flag on,
-- up to the number in Admin > Settings > Homepage (track_count, unchanged).
-- Every comedian starts with the flag off, existing and new; the super admin turns it on
-- one by one with the house icon in Admin > Comedians.

alter table public.comedians add column if not exists on_homepage boolean not null default false;

-- Dina asked for every existing comedian to start off the homepage.
update public.comedians set on_homepage = false where on_homepage;

-- Managers can edit their comedian profile, but not this flag:
-- a new profile from anyone else starts off, an edit keeps the old value.
create or replace function private.guard_comedian_homepage()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.on_homepage := false;
    else
      new.on_homepage := old.on_homepage;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_comedian_homepage on public.comedians;
create trigger guard_comedian_homepage before insert or update on public.comedians
  for each row execute function private.guard_comedian_homepage();

-- House icon: turn one comedian on or off. Returns the number of comedians changed (0 or 1).
create or replace function public.admin_set_comedian_homepage(p_id uuid, p_on boolean)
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
  update public.comedians set on_homepage = p_on where id = p_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.admin_set_comedian_homepage(uuid, boolean) from public, anon;
grant execute on function public.admin_set_comedian_homepage(uuid, boolean) to authenticated;
