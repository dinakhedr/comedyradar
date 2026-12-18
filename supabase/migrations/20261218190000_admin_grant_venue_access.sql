-- Admin > Accounts > one account: Dina can give someone access to a venue page too (18 Dec 2026).
-- Same as before for comedians and groups; venues take Managers only, the same as venue claims.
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
  if p_role not in ('manager', 'moderator') or p_kind not in ('comedian', 'group', 'venue')
     or (p_kind = 'venue' and p_role <> 'manager') then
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
