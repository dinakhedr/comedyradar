-- "Club" flag for comedy groups (Dina, 2026-11-28).
-- A comedy club (e.g. Cairo Comedy Club) is a group with no members. When the flag is on,
-- the public site shows a teal CLUB tag instead of the yellow GROUP tag.
-- Only the super admin sets it (Admin > Groups > Add new / Edit). The existing RLS policies of
-- comedy_groups already cover the new column; the trigger below stops creators from changing it.

alter table public.comedy_groups add column if not exists is_club boolean not null default false;

comment on column public.comedy_groups.is_club is
  'True for a comedy club (shown with a CLUB tag instead of GROUP). Only the super admin changes it.';

-- Creators cannot change the flag: a new group starts off, an edit keeps the old value.
create or replace function private.guard_group_club()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.is_club := false;
    else
      new.is_club := old.is_club;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_group_club on public.comedy_groups;
create trigger guard_group_club before insert or update on public.comedy_groups
  for each row execute function private.guard_group_club();
