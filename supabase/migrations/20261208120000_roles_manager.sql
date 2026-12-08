-- Roles renamed (Dina, 8 Dec 2026, roles plan part 2):
--   page role "admin" becomes "manager"; "moderator" stays.
--   accounts.account_type is dropped: what someone is comes from their pages
--   (Manager on any page = Manager, only Moderator = Moderator, no pages = Member).

-- 1. Rename the role. Stored rows, defaults and invites follow automatically.
alter type public.profile_role rename value 'admin' to 'manager';
-- Team invites keep their roles in a list; rename the word there too.
update public.dashboard_members
   set selected = replace(selected::text, '"role": "admin"', '"role": "manager"')::jsonb
 where selected::text like '%"role": "admin"%';

-- What an account is, from its pages: manager, moderator or member.
create or replace function private.account_role(p_id uuid)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when exists (select 1 from public.profile_access pa
                 where pa.account_id = p_id and pa.status = 'active' and pa.role = 'manager') then 'manager'
    when exists (select 1 from public.profile_access pa
                 where pa.account_id = p_id and pa.status = 'active') then 'moderator'
    else 'member'
  end;
$$;
revoke all on function private.account_role(uuid) from public;

-- 2. Every database function that compared with 'admin' now uses 'manager'.
--    (Same functions, same rights; only the word changes.)
do $$
declare
  r record;
  v_def text;
begin
  for r in
    select p.oid, n.nspname, p.proname
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where p.prokind = 'f'
      and (n.nspname, p.proname) in (
        ('private', 'profile_role_for'), ('private', 'is_group_admin'), ('private', 'is_profile_admin'),
        ('private', 'is_comedian_admin'), ('private', 'grant_creator_admin'), ('private', 'keep_one_admin'),
        ('public', 'admin_review_queue'), ('public', 'find_profiles'), ('public', 'team_invite'),
        ('public', 'answer_team_invite'), ('public', 'admin_decide_claim'), ('public', 'admin_change_access'),
        ('public', 'admin_profiles'), ('public', 'admin_grant_access'), ('public', 'admin_overview'))
  loop
    v_def := replace(pg_get_functiondef(r.oid), '''admin''', '''manager''');
    -- The review queue showed the claimant's account type; it now shows their role.
    v_def := replace(v_def, '''account_type'', a.account_type', '''role'', private.account_role(a.id)');
    execute v_def;
  end loop;
end;
$$;


-- 3. Functions that used account_type.
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  -- Metadata is user-editable: it is used only for the display name.
  insert into public.accounts (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'))
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function private.admin_account_row(p_id uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', a.id,
    'name', a.display_name,
    'email', u.email,
    'phone', a.phone,
    'avatar_url', a.avatar_url,
    'type', private.account_role(a.id),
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

create or replace function public.admin_accounts(p_q text, p_type text, p_status text)
returns jsonb
language plpgsql stable security definer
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
           'members', count(*) filter (where x.role = 'member' and not x.is_super_admin),
           'moderators', count(*) filter (where x.role = 'moderator'),
           'managers', count(*) filter (where x.role = 'manager'),
           'unconfirmed', count(*) filter (where x.email_confirmed_at is null and not x.is_suspended),
           'suspended', count(*) filter (where x.is_suspended),
           'new_7', count(*) filter (where x.created >= now() - interval '7 days'))
  into v_stats
  from (
    select private.account_role(a.id) as role, a.is_super_admin, a.is_suspended, u.email_confirmed_at,
           coalesce(u.created_at, a.created_at) as created
    from public.accounts a left join auth.users u on u.id = a.id
  ) x;

  select coalesce(jsonb_agg(private.admin_account_row(x.id) order by x.created desc), '[]'::jsonb)
  into v_rows
  from (
    select a.id, coalesce(u.created_at, a.created_at) as created
    from public.accounts a
    left join auth.users u on u.id = a.id
    where (coalesce(p_type, '') = ''
           or (p_type = 'member' and not a.is_super_admin and private.account_role(a.id) = 'member')
           or (p_type in ('moderator', 'manager') and private.account_role(a.id) = p_type)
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

-- 4. The account type is gone.
drop function if exists public.admin_set_account_type(uuid, text);
alter table public.accounts drop column if exists account_type;
