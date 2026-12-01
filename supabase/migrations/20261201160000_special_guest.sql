-- "Special guest" flag for lineup comedians (Dina, 2026-12-01).
-- The super admin stars a comedian under "Also in the lineup" on Admin > Edit show; the public
-- show page then puts a yellow SPECIAL GUEST label on their photo in "On stage".
-- The existing RLS policies of show_performers already cover the new column; the trigger below
-- stops creators and tagged comedians from changing it.

alter table public.show_performers add column if not exists is_special_guest boolean not null default false;

comment on column public.show_performers.is_special_guest is
  'True when this lineup comedian is billed as a special guest. Only the super admin changes it.';

-- Only the super admin sets the flag: a new row starts off, an edit by anyone else keeps the old value.
create or replace function private.guard_special_guest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.is_special_guest := false;
    else
      new.is_special_guest := old.is_special_guest;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_special_guest on public.show_performers;
create trigger guard_special_guest before insert or update on public.show_performers
  for each row execute function private.guard_special_guest();
