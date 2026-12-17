-- "Opening act" flag for lineup comedians (Dina, 2026-12-17), next to "Special guest".
-- The super admin clicks the mic on a comedian under "Also in the lineup" on Admin > Edit show;
-- the public show page then puts a teal OPENING ACT label on their photo in "On stage".
-- A comedian is a special guest or an opening act, never both.
-- The existing RLS policies of show_performers already cover the new column; the trigger below
-- stops creators and tagged comedians from changing it.

alter table public.show_performers add column if not exists is_opening_act boolean not null default false;

comment on column public.show_performers.is_opening_act is
  'True when this lineup comedian is billed as the opening act. Only the super admin changes it.';

alter table public.show_performers drop constraint if exists show_performers_guest_or_opener;
alter table public.show_performers add constraint show_performers_guest_or_opener
  check (not (is_special_guest and is_opening_act));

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
    else
      new.is_special_guest := old.is_special_guest;
      new.is_opening_act := old.is_opening_act;
    end if;
  end if;
  return new;
end;
$$;
