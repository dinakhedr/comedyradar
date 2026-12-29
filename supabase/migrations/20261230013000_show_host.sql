-- "Host" flag for lineup comedians (Dina, 2026-12-30), next to "Special guest" and "Opening act".
-- The super admin clicks the megaphone on a comedian under "Also in the lineup" on Admin > Edit show;
-- the public show page then puts a pink HOST label on their photo in "On stage".
-- A comedian has one role only: host, special guest or opening act.
-- The existing RLS policies of show_performers already cover the new column; the trigger below
-- stops creators and tagged comedians from changing it.

alter table public.show_performers add column if not exists is_host boolean not null default false;

comment on column public.show_performers.is_host is
  'True when this lineup comedian hosts the show. Only the super admin changes it.';

alter table public.show_performers drop constraint if exists show_performers_host_only;
alter table public.show_performers add constraint show_performers_host_only
  check (not (is_host and (is_special_guest or is_opening_act)));

-- Only the super admin sets the flags: a new row starts off, an edit by anyone else keeps the old values.
create or replace function private.guard_special_guest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.is_special_guest := false;
      new.is_opening_act := false;
      new.is_host := false;
    else
      new.is_special_guest := old.is_special_guest;
      new.is_opening_act := old.is_opening_act;
      new.is_host := old.is_host;
    end if;
  end if;
  return new;
end;
$$;
