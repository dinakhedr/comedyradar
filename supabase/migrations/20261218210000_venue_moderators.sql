-- Venue Moderators, like comedians and groups (Dina, 18 Dec 2026).
-- Until now a venue had Managers only. Now, the same as comedian and group pages:
--   Manager:   everything they could do before (venue details and logo, and the venue's shows).
--   Moderator: the venue's shows only (add and edit them; new shows still wait for Dina's review).
-- Dina can give either role from Admin > Accounts, and approve a venue claim as either role.
-- This script also includes the earlier venue change (20261218190000), so running this one is enough.

-- 1. Who is a Manager of a venue (details, logo).
create or replace function private.is_venue_manager(p_venue uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profile_access pa
    join public.accounts acc on acc.id = pa.account_id and not acc.is_suspended
    where pa.account_id = (select auth.uid())
      and pa.venue_id = p_venue
      and pa.status = 'active'
      and pa.role = 'manager'
  );
$$;
revoke all on function private.is_venue_manager(uuid) from public;
grant execute on function private.is_venue_manager(uuid) to anon, authenticated, service_role;

-- 2. Who works on a venue at all (Manager or Moderator): reads the venue and manages its shows.
create or replace function private.can_manage_venue(p_venue uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profile_access pa
    join public.accounts acc on acc.id = pa.account_id and not acc.is_suspended
    where pa.account_id = (select auth.uid())
      and pa.venue_id = p_venue
      and pa.status = 'active'
      and pa.role in ('manager', 'moderator')
  );
$$;
revoke all on function private.can_manage_venue(uuid) from public;
grant execute on function private.can_manage_venue(uuid) to anon, authenticated, service_role;

-- 3. Venue details, the logo and the logo folder stay with Managers.
--    Same functions as before; only the check changes. Stops if a function doesn't read as expected.
do $$
declare
  r record;
  v_old text;
  v_new text;
begin
  for r in
    select p.oid, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname, p.proname) in (('public', 'manager_update_venue'), ('public', 'manager_set_venue_logo'))
  loop
    v_old := pg_get_functiondef(r.oid);
    v_new := replace(v_old, 'private.can_manage_venue(p_id)', 'private.is_venue_manager(p_id)');
    if v_new = v_old then
      raise exception 'venue_moderators: % did not change', r.proname;
    end if;
    execute v_new;
  end loop;

  -- Storage: the venue logo folder ("venues" bucket) is Managers only; venue show posters stay open to both.
  select pg_get_functiondef('private.can_write_object(text, text)'::regprocedure) into v_old;
  v_new := regexp_replace(v_old,
    '(when ''venues'' then\s*)private\.can_manage_venue\(',
    '\1private.is_venue_manager(');
  if v_new = v_old then
    raise exception 'venue_moderators: can_write_object did not change';
  end if;
  execute v_new;

  -- Venue claims can be approved as Manager or Moderator.
  select pg_get_functiondef('public.admin_decide_claim(uuid, text, boolean, text, text)'::regprocedure) into v_old;
  v_new := replace(v_old, ' or (v_r.venue_id is not null and p_decision <> ''manager'')', '');
  if v_new = v_old then
    raise exception 'venue_moderators: admin_decide_claim did not change';
  end if;
  execute v_new;
end;
$$;

-- 4. Admin > Accounts: give access to a comedian, group or venue, as Manager or Moderator.
create or replace function public.admin_grant_access(p_kind text, p_id uuid, p_email text, p_role text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account uuid;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  if p_role not in ('manager', 'moderator') or p_kind not in ('comedian', 'group', 'venue') then
    return 'not_found';
  end if;
  if not exists (select 1 from public.comedians where p_kind = 'comedian' and id = p_id)
     and not exists (select 1 from public.comedy_groups where p_kind = 'group' and id = p_id)
     and not exists (select 1 from public.venues where p_kind = 'venue' and id = p_id) then
    return 'not_found';
  end if;
  select u.id into v_account from auth.users u join public.accounts a on a.id = u.id
  where lower(u.email) = lower(btrim(coalesce(p_email, '')));
  if v_account is null then
    return 'no_account';
  end if;

  update public.profile_access
  set role = p_role::public.profile_role, status = 'active'
  where account_id = v_account
    and ((p_kind = 'comedian' and comedian_id = p_id)
      or (p_kind = 'group' and group_id = p_id)
      or (p_kind = 'venue' and venue_id = p_id));
  if not found then
    insert into public.profile_access (account_id, comedian_id, group_id, venue_id, role, status, invited_by)
    values (v_account,
            case when p_kind = 'comedian' then p_id end,
            case when p_kind = 'group' then p_id end,
            case when p_kind = 'venue' then p_id end,
            p_role::public.profile_role, 'active', (select auth.uid()));
  end if;
  return 'ok';
end;
$$;
revoke all on function public.admin_grant_access(text, uuid, text, text) from public;
grant execute on function public.admin_grant_access(text, uuid, text, text) to authenticated;
