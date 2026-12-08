-- Accounts upgrade (Dina, 8 Dec 2026):
-- 1. New account type "member": everyone signs up the same way, new sign-ups start as Member.
-- 2. The full-screen account page in admin Accounts reads more (phone, access ids, claims, activity).
-- 3. Delete an account for good, by the super admin or by the person themselves
--    (Apple App Store guideline 5.1.1(v) and privacy laws: people can delete their own account).
--    Public comedian and group pages stay; the person and their personal data go.

-- ---------------------------------------------------------------------------
-- 1. Member type
-- ---------------------------------------------------------------------------
alter table public.accounts drop constraint if exists accounts_account_type_check;
alter table public.accounts
  add constraint accounts_account_type_check check (account_type in ('member', 'comedian', 'manager'));
alter table public.accounts alter column account_type set default 'member';

create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_type text := new.raw_user_meta_data ->> 'account_type';
begin
  -- Metadata is user-editable: it is used only for the display name and a
  -- label, never for permissions. New sign-ups are members.
  insert into public.accounts (id, display_name, account_type)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    case when v_type in ('member', 'comedian', 'manager') then v_type else 'member' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.admin_set_account_type(p_id uuid, p_type text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  if p_type is null or p_type not in ('member', 'comedian', 'manager') then
    return 'bad_value';
  end if;
  update public.accounts set account_type = p_type where id = p_id;
  if not found then
    return 'not_found';
  end if;
  return 'ok';
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Account row and detail
-- ---------------------------------------------------------------------------
create or replace function private.admin_account_row(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', a.id,
    'name', a.display_name,
    'email', u.email,
    'phone', a.phone,
    'type', a.account_type,
    'created_at', coalesce(u.created_at, a.created_at),
    'last_sign_in_at', u.last_sign_in_at,
    'confirmed', u.email_confirmed_at is not null,
    'confirmed_at', u.email_confirmed_at,
    'provider', coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
    'two_step', exists (select 1 from auth.mfa_factors f where f.user_id = a.id and f.status = 'verified'),
    'suspended', a.is_suspended,
    'super_admin', a.is_super_admin,
    'team_member', exists (select 1 from public.dashboard_members dm where dm.member_account_id = a.id and dm.status = 'active'),
    'status', case when a.is_suspended then 'suspended' when u.email_confirmed_at is null then 'unconfirmed' else 'active' end,
    'profiles', coalesce((
      select jsonb_agg(jsonb_build_object('access_id', pa.id, 'profile_id', coalesce(pa.comedian_id, pa.group_id),
                                          'name', coalesce(c.name, g.name), 'kind', case when pa.group_id is null then 'comedian' else 'group' end,
                                          'slug', coalesce(c.slug, g.slug), 'role', pa.role, 'via_team', pa.via_dashboard_member_id is not null)
                       order by pa.role, lower(coalesce(c.name, g.name)))
      from public.profile_access pa
      left join public.comedians c on c.id = pa.comedian_id
      left join public.comedy_groups g on g.id = pa.group_id
      where pa.account_id = a.id and pa.status = 'active'), '[]'::jsonb))
  from public.accounts a
  left join auth.users u on u.id = a.id
  where a.id = p_id;
$$;
revoke all on function private.admin_account_row(uuid) from public;

create or replace function public.admin_account(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when not private.is_super_admin() then null else
    private.admin_account_row(p_id) || jsonb_build_object(
      'team', coalesce((
        select jsonb_agg(jsonb_build_object('name', coalesce(ma.display_name, dm.invite_email), 'status', dm.status) order by dm.invited_at)
        from public.dashboard_members dm left join public.accounts ma on ma.id = dm.member_account_id
        where dm.owner_account_id = p_id and dm.status in ('invited', 'active')), '[]'::jsonb),
      'member_of', coalesce((
        select jsonb_agg(jsonb_build_object('name', oa.display_name, 'scope', dm.scope) order by dm.invited_at)
        from public.dashboard_members dm join public.accounts oa on oa.id = dm.owner_account_id
        where dm.member_account_id = p_id and dm.status = 'active'), '[]'::jsonb),
      'claims', coalesce((
        select jsonb_agg(jsonb_build_object('name', coalesce(c.name, g.name), 'kind', case when r.group_id is null then 'comedian' else 'group' end,
                                            'method', r.proof_method, 'status', r.status, 'created_at', r.created_at)
                         order by r.created_at desc)
        from public.access_requests r
        left join public.comedians c on c.id = r.comedian_id
        left join public.comedy_groups g on g.id = r.group_id
        where r.account_id = p_id and r.type = 'claim'), '[]'::jsonb),
      'activity', coalesce((
        select jsonb_agg(x order by x ->> 'at' desc) from (
          select jsonb_build_object('at', l.created_at, 'action', l.action, 'type', l.entity_type, 'name', l.details ->> 'name') as x
          from public.activity_log l
          where l.account_id = p_id
          order by l.created_at desc
          limit 8) s), '[]'::jsonb))
  end
  where exists (select 1 from public.accounts where id = p_id);
$$;

-- The list: stats count members, and the type filter takes 'member'.
create or replace function public.admin_accounts(p_q text, p_type text, p_status text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(btrim(coalesce(p_q, '')), '');
  v_stats jsonb;
  v_rows jsonb;
begin
  if not private.is_super_admin() then
    return null;
  end if;

  select jsonb_build_object(
           'total', count(*),
           'members', count(*) filter (where a.account_type = 'member'),
           'comedians', count(*) filter (where a.account_type = 'comedian'),
           'managers', count(*) filter (where a.account_type = 'manager'),
           'unconfirmed', count(*) filter (where u.email_confirmed_at is null and not a.is_suspended),
           'suspended', count(*) filter (where a.is_suspended),
           'new_7', count(*) filter (where coalesce(u.created_at, a.created_at) >= now() - interval '7 days'))
  into v_stats
  from public.accounts a left join auth.users u on u.id = a.id;

  select coalesce(jsonb_agg(private.admin_account_row(x.id) order by x.created desc), '[]'::jsonb)
  into v_rows
  from (
    select a.id, coalesce(u.created_at, a.created_at) as created
    from public.accounts a
    left join auth.users u on u.id = a.id
    where (coalesce(p_type, '') = ''
           or (p_type in ('member', 'comedian', 'manager') and a.account_type = p_type)
           or (p_type = 'team' and exists (select 1 from public.dashboard_members dm
                                           where dm.member_account_id = a.id and dm.status = 'active')))
      and (coalesce(p_status, '') = ''
           or (p_status = 'suspended' and a.is_suspended)
           or (p_status = 'unconfirmed' and not a.is_suspended and u.email_confirmed_at is null)
           or (p_status = 'active' and not a.is_suspended and u.email_confirmed_at is not null))
      and (v_q is null or coalesce(a.display_name, '') ilike '%' || v_q || '%' or coalesce(u.email, '') ilike '%' || v_q || '%')
    order by coalesce(u.created_at, a.created_at) desc
    limit 300
  ) x;

  return jsonb_build_object('stats', v_stats, 'rows', v_rows);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Delete an account for good
-- ---------------------------------------------------------------------------
-- A deleted person's page access goes with them, even when they were the
-- page's only admin (the page then has no admin, like a page nobody claimed).
-- private.erase_account marks the account being erased for this transaction only.
create or replace function private.keep_one_admin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Only requests from the API are checked; the super admin may reassign.
  if current_setting('role', true) not in ('anon', 'authenticated') or private.is_super_admin() then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' and current_setting('app.erasing_account', true) = old.account_id::text then
    return old;
  end if;

  if old.role = 'admin' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'admin' or new.status <> 'active')
     and not exists (
       select 1 from public.profile_access pa
       where pa.id <> old.id
         and pa.role = 'admin' and pa.status = 'active'
         and (pa.comedian_id = old.comedian_id or pa.group_id = old.group_id)
     ) then
    raise exception 'A profile must always keep at least one admin'
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

-- Erases one account. Called only by the two public functions below, which check
-- who may do it. Deleting the auth.users row cascades to accounts, page access,
-- team rows, claims, link requests and invites (see the foreign keys); rows that
-- only point at the person (decided_by, created_by...) are set to null.
-- Files (claim documents) are removed by the app through the Storage API first.
create or replace function private.erase_account(p_id uuid, p_by uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_started timestamptz := now();  -- the time of this transaction
begin
  select lower(u.email) into v_email from auth.users u where u.id = p_id;
  if not found then
    return 'not_found';
  end if;

  if v_email is not null then
    delete from public.contact_messages where lower(email) = v_email;
    delete from public.newsletter_subscribers where lower(email) = v_email;
  end if;

  perform set_config('app.erasing_account', p_id::text, true);
  delete from auth.users where id = p_id;  -- cascades to public.accounts and the rest
  perform set_config('app.erasing_account', '', true);

  -- The activity log keeps what happened, never who the person was:
  -- rows written by this deletion (cascades) and any row that holds their email.
  update public.activity_log
  set details = jsonb_build_object('table', details -> 'table', 'name', 'Deleted account')
  where (created_at = v_started and entity_type in ('profile_access', 'access_request', 'dashboard_member', 'team', 'claim', 'access'))
     or (v_email is not null and details::text ilike '%' || v_email || '%');

  insert into public.activity_log (account_id, action, entity_type, entity_id, details)
  values (p_by, 'delete', 'account', null, jsonb_build_object('name', 'Deleted account'));
  return 'ok';
end;
$$;
revoke all on function private.erase_account(uuid, uuid) from public;

-- Super admin deletes someone else's account. p_email must match (typed on the confirm page).
-- Returns 'ok', 'forbidden', 'protected' (a super admin), 'mismatch' or 'not_found'.
create or replace function public.admin_delete_account(p_id uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_super boolean;
  v_email text;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  select a.is_super_admin, lower(u.email) into v_super, v_email
  from public.accounts a left join auth.users u on u.id = a.id where a.id = p_id;
  if not found then
    return 'not_found';
  end if;
  if v_super or p_id = (select auth.uid()) then
    return 'protected';
  end if;
  if v_email is null or v_email <> lower(btrim(coalesce(p_email, ''))) then
    return 'mismatch';
  end if;
  return private.erase_account(p_id, (select auth.uid()));
end;
$$;

-- A person deletes their own account (My account > Delete my account).
-- Super admins can't delete themselves here. Returns 'ok', 'forbidden', 'protected' or 'mismatch'.
create or replace function public.delete_my_account(p_email text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
  v_email text;
begin
  if v_id is null then
    return 'forbidden';
  end if;
  if exists (select 1 from public.accounts where id = v_id and is_super_admin) then
    return 'protected';
  end if;
  select lower(email) into v_email from auth.users where id = v_id;
  if v_email is null or v_email <> lower(btrim(coalesce(p_email, ''))) then
    return 'mismatch';
  end if;
  return private.erase_account(v_id, null);
end;
$$;

revoke all on function public.admin_delete_account(uuid, text) from public;
revoke all on function public.delete_my_account(text) from public;
grant execute on function public.admin_delete_account(uuid, text) to authenticated;
grant execute on function public.delete_my_account(text) to authenticated;
