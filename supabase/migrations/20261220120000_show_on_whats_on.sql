-- "Featured on What's on" flag for shows and tour dates (Dina, 2026-12-20).
-- The Featured row on /whats-on lists only upcoming published shows with the flag on.
-- Every show starts off: none is featured until the super admin switches it on with
-- the sparkle icon in Admin > Shows and tours.

alter table public.shows add column if not exists on_whats_on boolean not null default false;

-- Creators cannot change the flag: a new show always starts off, an edit keeps the old value.
create or replace function private.guard_show_whats_on()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_restricted_user() then
    if tg_op = 'INSERT' then
      new.on_whats_on := false;
    else
      new.on_whats_on := old.on_whats_on;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_show_whats_on on public.shows;
create trigger guard_show_whats_on before insert or update on public.shows
  for each row execute function private.guard_show_whats_on();

-- Sparkle icon: turn one show on or off. Returns the number of shows changed (0 or 1).
create or replace function public.admin_set_show_whats_on(p_id uuid, p_on boolean)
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
  update public.shows set on_whats_on = p_on where id = p_id;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.admin_set_show_whats_on(uuid, boolean) from public, anon;
grant execute on function public.admin_set_show_whats_on(uuid, boolean) to authenticated;
