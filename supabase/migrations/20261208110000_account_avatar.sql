-- Profile photo for every account (Dina, 8 Dec 2026): My account > Your details.
-- Stored in the public bucket "avatars", one folder per account: avatars/<account_id>/...

alter table public.accounts add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- The photo address must point at the account's own folder in the avatars bucket
-- (so nobody can put an outside link there). The super admin may clear it.
create or replace function private.guard_avatar_url()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.avatar_url is not null
     and new.avatar_url !~ ('^https://[^/[:space:]]+/storage/v1/object/public/avatars/' || new.id::text || '/[A-Za-z0-9._-]+$') then
    raise exception 'The photo must be uploaded to your own avatars folder'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_avatar_url on public.accounts;
create trigger guard_avatar_url before insert or update of avatar_url on public.accounts
  for each row execute function private.guard_avatar_url();

-- Writing: each account only in its own folder (super admin anywhere).
create or replace function private.can_write_object(p_bucket text, p_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select
    private.is_super_admin()
    or (
      private.is_active_account()
      and case p_bucket
        when 'comedians' then
          private.is_comedian_admin(private.try_uuid((storage.foldername(p_name))[1]))
        when 'groups' then
          private.is_group_admin(private.try_uuid((storage.foldername(p_name))[1]))
        when 'podcasts' then
          private.can_manage_podcast(private.try_uuid((storage.foldername(p_name))[1]))
        when 'posters' then
          case (storage.foldername(p_name))[1]
            when 'comedian' then private.can_manage_comedian(private.try_uuid((storage.foldername(p_name))[2]))
            when 'group'    then private.can_manage_group(private.try_uuid((storage.foldername(p_name))[2]))
            else false
          end
        when 'claim-documents' then
          private.try_uuid((storage.foldername(p_name))[1]) = (select auth.uid())
        when 'avatars' then
          private.try_uuid((storage.foldername(p_name))[1]) = (select auth.uid())
        else false
      end
    );
$$;

-- Reading: avatars are public like the other images.
drop policy if exists "Public images are readable" on storage.objects;
create policy "Public images are readable" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('posters', 'comedians', 'groups', 'podcasts', 'venues', 'avatars'));

-- The account row for admin Accounts shows the photo too.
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
    'avatar_url', a.avatar_url,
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
