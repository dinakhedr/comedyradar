-- "Show all comedians equally" flag for shows (Dina, 2026-12-01, option B).
-- When it is on, the public show page lists the whole lineup side by side at the top, each with
-- photo, yellow name and link, instead of the main act alone with "With A and B" under it.
-- Only the super admin sets it (tick in Admin > Edit show); the trigger stops anyone else.

alter table public.shows add column if not exists equal_lineup boolean not null default false;

comment on column public.shows.equal_lineup is
  'True when the show page lists the whole lineup like the main act. Only the super admin changes it.';

create or replace function private.guard_equal_lineup()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.equal_lineup := false;
    else
      new.equal_lineup := old.equal_lineup;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_equal_lineup on public.shows;
create trigger guard_equal_lineup before insert or update on public.shows
  for each row execute function private.guard_equal_lineup();
