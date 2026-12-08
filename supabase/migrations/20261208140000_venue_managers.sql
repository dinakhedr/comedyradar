-- Venue Managers (roles plan part 3b, Dina 8 Dec 2026).
-- People can claim a venue page. When Dina approves, the claimant becomes the venue's Manager:
-- they edit everything on the venue except its name and city (status, link and homepage flag
-- stay Dina's too). Shows they add at their venue wait for Dina's review
-- (guard_show already keeps a show pending unless it has a verified performer the
-- account manages).

-- 1. Access and claims can point at a venue.
alter table public.profile_access add column venue_id uuid references public.venues(id) on delete cascade;
alter table public.profile_access drop constraint profile_access_check;
alter table public.profile_access add constraint profile_access_one_page
  check (num_nonnulls(comedian_id, group_id, venue_id) = 1);
alter table public.profile_access add constraint profile_access_account_id_venue_id_key unique (account_id, venue_id);
create index on public.profile_access (venue_id);

alter table public.access_requests add column venue_id uuid references public.venues(id) on delete cascade;
alter table public.access_requests drop constraint access_requests_check;
alter table public.access_requests add constraint access_requests_one_page
  check (num_nonnulls(comedian_id, group_id, venue_id) = 1);
-- Venues are claimed, never offered by invite (no Moderators on venues yet).
alter table public.access_requests add constraint access_requests_venue_claims_only
  check (venue_id is null or type = 'claim');
-- "The comedian confirms" makes no sense for a venue.
alter table public.access_requests add constraint access_requests_venue_proof
  check (venue_id is null or proof_method is distinct from 'comedian_confirms');
create index on public.access_requests (venue_id);

-- 2. Who manages a venue.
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
      and pa.role = 'manager'
  );
$$;
revoke all on function private.can_manage_venue(uuid) from public;
grant execute on function private.can_manage_venue(uuid) to anon, authenticated, service_role;

-- 3. Venue Managers read their venue and edit it through two functions, like Admin > Venues,
-- but never its name, Arabic name, city, link, status or homepage flag
-- (Dina: "everything except the name and city").
create policy "Venue managers read their venue" on public.venues
  for select to authenticated
  using (private.can_manage_venue(id));

create or replace function public.manager_update_venue(p_id uuid, p_address text, p_website text, p_map_url text,
                                                       p_instagram text, p_facebook text, p_area text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_address text := nullif(btrim(regexp_replace(coalesce(p_address, ''), '\s+', ' ', 'g')), '');
  v_web text := nullif(btrim(coalesce(p_website, '')), '');
  v_map text := btrim(coalesce(p_map_url, ''));
  v_ig text := private.venue_social_url('instagram', p_instagram);
  v_fb text := private.venue_social_url('facebook', p_facebook);
  v_area text := nullif(btrim(regexp_replace(coalesce(p_area, ''), '\s+', ' ', 'g')), '');
begin
  if not (private.is_active_account() and private.can_manage_venue(p_id)) then
    return 'forbidden';
  end if;
  select name into v_name from public.venues where id = p_id;
  if v_name is null then
    return 'not_found';
  end if;
  if not private.venue_fields_ok(v_name, v_web, v_map, v_ig, v_fb) or length(coalesce(v_address, '')) > 200
     or length(coalesce(v_area, '')) > 60 then
    return 'bad_value';
  end if;
  update public.venues
     set address = v_address, area = v_area, website = v_web, map_url = v_map,
         instagram_url = v_ig, facebook_url = v_fb
   where id = p_id;
  return 'ok';
end;
$$;

create or replace function public.manager_set_venue_logo(p_id uuid, p_logo_url text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text := nullif(btrim(coalesce(p_logo_url, '')), '');
begin
  if not (private.is_active_account() and private.can_manage_venue(p_id)) then
    return 'forbidden';
  end if;
  if v_url is not null and (
       length(v_url) > 500
       or v_url !~ ('^https://[^/\s]+/storage/v1/object/public/venues/' || p_id::text || '/[A-Za-z0-9._-]+$')) then
    return 'bad_value';
  end if;
  update public.venues set logo_url = v_url where id = p_id;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

revoke all on function public.manager_update_venue(uuid, text, text, text, text, text, text) from public;
revoke all on function public.manager_set_venue_logo(uuid, text) from public;
grant execute on function public.manager_update_venue(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.manager_set_venue_logo(uuid, text) to authenticated;

-- Venue Managers upload their venue's logo into venues/<venue id>/.
CREATE OR REPLACE FUNCTION private.can_write_object(p_bucket text, p_name text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        when 'venues' then
          private.can_manage_venue(private.try_uuid((storage.foldername(p_name))[1]))
        when 'claim-documents' then
          private.try_uuid((storage.foldername(p_name))[1]) = (select auth.uid())
        when 'avatars' then
          private.try_uuid((storage.foldername(p_name))[1]) = (select auth.uid())
        else false
      end
    );
$function$;

-- 4. Functions that know about pages now know about venues.
CREATE OR REPLACE FUNCTION public.admin_decide_claim(p_id uuid, p_decision text, p_verify boolean, p_reason text, p_note text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_r public.access_requests%rowtype;
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 1000), '');
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 1000), '');
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  select * into v_r from public.access_requests where id = p_id and type = 'claim' for update;
  if not found or v_r.status <> 'pending' then
    return 'not_found';
  end if;

  if p_decision = 'more_proof' then
    update public.access_requests set decision_reason = v_reason, admin_note = coalesce(v_note, admin_note) where id = p_id;
    return 'ok';
  end if;

  if p_decision = 'reject' then
    update public.access_requests
    set status = 'rejected', decided_by = v_uid, decided_at = now(), decision_reason = v_reason, admin_note = coalesce(v_note, admin_note)
    where id = p_id;
    return 'ok';
  end if;

  if p_decision not in ('manager', 'moderator') or (v_r.venue_id is not null and p_decision <> 'manager') then
    return 'not_found';
  end if;

  update public.access_requests
  set status = 'approved', role = p_decision::public.profile_role, decided_by = v_uid, decided_at = now(),
      decision_reason = v_reason, admin_note = coalesce(v_note, admin_note)
  where id = p_id;

  -- The claimant gets the role (an existing row for the same profile is updated).
  update public.profile_access
  set role = p_decision::public.profile_role, status = 'active'
  where account_id = v_r.account_id
    and (comedian_id = v_r.comedian_id or group_id = v_r.group_id or venue_id = v_r.venue_id);
  if not found then
    insert into public.profile_access (account_id, comedian_id, group_id, venue_id, role, status, invited_by)
    values (v_r.account_id, v_r.comedian_id, v_r.group_id, v_r.venue_id, p_decision::public.profile_role, 'active', v_uid);
  end if;

  if p_verify then
    update public.comedians set verified = true where id = v_r.comedian_id;
    update public.comedy_groups set verified = true where id = v_r.group_id;
  end if;
  return 'ok';
end;
$function$;

CREATE OR REPLACE FUNCTION private.keep_one_admin()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  -- Only requests from the API are checked; the super admin may reassign.
  if current_setting('role', true) not in ('anon', 'authenticated') or private.is_super_admin() then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' and current_setting('app.erasing_account', true) = old.account_id::text then
    return old;
  end if;

  if old.role = 'manager' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'manager' or new.status <> 'active')
     and not exists (
       select 1 from public.profile_access pa
       where pa.id <> old.id
         and pa.role = 'manager' and pa.status = 'active'
         and (pa.comedian_id = old.comedian_id or pa.group_id = old.group_id or pa.venue_id = old.venue_id)
     ) then
    raise exception 'A profile must always keep at least one admin'
      using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$function$;

drop function public.find_profiles(text);
CREATE OR REPLACE FUNCTION public.find_profiles(q text)
 RETURNS TABLE(kind text, id uuid, name text, name_ar text, slug text, photo_url text, status public.content_status, has_admin boolean, score real, place text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with hits as (
    select 'comedian'::text as kind, c.id, c.name, c.name_ar, c.slug, c.photo_url, c.status,
           exists (select 1 from public.profile_access pa
                   where pa.comedian_id = c.id and pa.role = 'manager' and pa.status = 'active') as has_admin,
           greatest(private.search_score(c.name, q), private.search_score(c.name_ar, q)) as score,
           null::text as place
    from public.comedians c
    where c.status in ('published', 'pending')
    union all
    select 'group', g.id, g.name, g.name_ar, g.slug, g.photo_url, g.status,
           exists (select 1 from public.profile_access pa
                   where pa.group_id = g.id and pa.role = 'manager' and pa.status = 'active'),
           greatest(private.search_score(g.name, q), private.search_score(g.name_ar, q)),
           null::text
    from public.comedy_groups g
    where g.status in ('published', 'pending')
    union all
    -- Venues (8 Dec 2026): only published ones; Comedy Radar adds venues.
    select 'venue', v.id, v.name, v.name_ar, v.slug, v.logo_url, v.status,
           exists (select 1 from public.profile_access pa
                   where pa.venue_id = v.id and pa.role = 'manager' and pa.status = 'active'),
           greatest(private.search_score(v.name, q), private.search_score(v.name_ar, q)),
           ci.name
    from public.venues v
    join public.cities ci on ci.id = v.city_id
    where v.status = 'published'
  )
  select h.kind, h.id, h.name, h.name_ar,
         case when h.status = 'published' then h.slug end,
         case when h.status = 'published' then h.photo_url end,
         h.status, h.has_admin, h.score, h.place
  from hits h
  where (select auth.uid()) is not null
    and length(regexp_replace(coalesce(q, ''), '\s+', '', 'g')) >= 2
    and h.score >= 0.45
  order by h.score desc, h.name
  limit 12;
$function$;

revoke all on function public.find_profiles(text) from public;
grant execute on function public.find_profiles(text) to authenticated;

CREATE OR REPLACE FUNCTION public.admin_review_queue()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_pending jsonb;
  v_done jsonb;
begin
  if not private.is_super_admin() then
    return null;
  end if;

  with items as (
    -- Claims
    select 'claims'::text as type, r.id, r.created_at,
           coalesce(c.name, g.name, vc.name) as title,
           coalesce(a.display_name, u.email) as sub,
           case r.proof_method
             when 'official_dm' then 'DM from @' || coalesce(r.proof_value, '?')
             when 'comedian_confirms' then case when r.confirmed_at is not null then 'Confirmed by ' || r.confirmed_by_name else 'Not confirmed yet' end
             when 'document' then 'Document uploaded'
             else coalesce(r.proof_method, 'No proof')
           end as flag,
           jsonb_build_object(
             'profile', jsonb_build_object(
               'kind', case when r.comedian_id is not null then 'comedian' when r.group_id is not null then 'group' else 'venue' end,
               'id', coalesce(r.comedian_id, r.group_id, r.venue_id),
               'name', coalesce(c.name, g.name, vc.name), 'slug', coalesce(c.slug, g.slug, vc.slug),
               'status', coalesce(c.status, g.status, vc.status), 'verified', coalesce(c.verified, g.verified, false),
               'instagram_url', coalesce(c.instagram_url, g.instagram_url, vc.instagram_url),
               'admins', (select count(*) from public.profile_access pa
                          where pa.status = 'active' and pa.role = 'manager'
                            and (pa.comedian_id = r.comedian_id or pa.group_id = r.group_id or pa.venue_id = r.venue_id))),
             'claimant', jsonb_build_object(
               'name', a.display_name, 'email', u.email, 'role', private.account_role(a.id),
               'email_confirmed', u.email_confirmed_at is not null, 'created_at', a.created_at,
               'profiles', (select count(*) from public.profile_access pa where pa.account_id = r.account_id and pa.status = 'active')),
             'claim', jsonb_build_object(
               'relation', r.relation, 'role', r.role, 'proof_method', r.proof_method, 'proof_value', r.proof_value,
               'proof_file_path', r.proof_file_path, 'confirmed_at', r.confirmed_at, 'confirmed_by_name', r.confirmed_by_name,
               'decision_reason', r.decision_reason, 'admin_note', r.admin_note),
             'checks', jsonb_build_object(
               'other_open_claims', (select count(*) from public.access_requests o
                                     where o.type = 'claim' and o.status = 'pending' and o.id <> r.id
                                       and (o.comedian_id = r.comedian_id or o.group_id = r.group_id or o.venue_id = r.venue_id)),
               'handle_matches', r.proof_method = 'official_dm' and r.proof_value is not null
                                 and lower(coalesce(c.instagram_url, g.instagram_url, vc.instagram_url, '')) ~ ('instagram\.com/' || lower(r.proof_value) || '/?$'))
           ) as detail
    from public.access_requests r
    left join public.comedians c on c.id = r.comedian_id
    left join public.comedy_groups g on g.id = r.group_id
    left join public.venues vc on vc.id = r.venue_id
    left join public.accounts a on a.id = r.account_id
    left join auth.users u on u.id = r.account_id
    where r.type = 'claim' and r.status = 'pending'

    union all
    -- New profiles (comedians and groups waiting for review)
    select 'profiles', p.id, p.created_at, p.name,
           coalesce(a.display_name, u.email, 'Unknown'),
           p.kind,
           jsonb_build_object(
             'kind', p.kind, 'name', p.name, 'name_ar', p.name_ar, 'slug', p.slug, 'bio', p.bio,
             'photo_url', p.photo_url, 'instagram_url', p.instagram_url,
             'created_by', coalesce(a.display_name, u.email), 'created_by_email', u.email,
             'same_name', (select count(*) from public.comedians x where lower(x.name) = lower(p.name) and x.id <> p.id)
                        + (select count(*) from public.comedy_groups x where lower(x.name) = lower(p.name) and x.id <> p.id))
    from (
      select 'comedian'::text as kind, id, created_at, name, name_ar, slug, bio, photo_url, instagram_url, created_by
      from public.comedians where status = 'pending'
      union all
      select 'group', id, created_at, name, name_ar, slug, bio, photo_url, instagram_url, created_by
      from public.comedy_groups where status = 'pending'
    ) p
    left join public.accounts a on a.id = p.created_by
    left join auth.users u on u.id = p.created_by

    union all
    -- Shows waiting for review
    select 'shows', s.id, s.created_at, s.title,
           coalesce(perf.names, 'No performer'),
           case when s.ticket_url is null then 'No ticket link' else 'Ticket link' end,
           jsonb_build_object(
             'title', s.title, 'slug', s.slug, 'starts_at', s.starts_at, 'city', ci.name, 'venue', v.name,
             'ticket_url', s.ticket_url, 'price_min', s.price_min, 'price_max', s.price_max, 'currency', s.currency,
             'performers', perf.names, 'any_verified', coalesce(perf.any_verified, false),
             'created_by', coalesce(a.display_name, u.email), 'poster_url', coalesce(s.poster_url, s.poster_tall_url))
    from public.shows s
    left join public.cities ci on ci.id = s.city_id
    left join public.venues v on v.id = s.venue_id
    left join public.accounts a on a.id = s.created_by
    left join auth.users u on u.id = s.created_by
    left join lateral (
      select string_agg(coalesce(c.name, g.name), ', ' order by sp.billing_order) as names,
             bool_or(coalesce(c.verified, g.verified)) as any_verified
      from public.show_performers sp
      left join public.comedians c on c.id = sp.comedian_id
      left join public.comedy_groups g on g.id = sp.group_id
      where sp.show_id = s.id
    ) perf on true
    where s.status = 'pending'

    union all
    -- Venues suggested by creators
    select 'venues', v.id, null::timestamptz, v.name, ci.name, 'Suggested venue',
           jsonb_build_object('name', v.name, 'city', ci.name, 'address', v.address, 'map_url', v.map_url,
                              'suggested_by', coalesce(a.display_name, u.email),
                              'same_name', (select count(*) from public.venues x where lower(x.name) = lower(v.name) and x.id <> v.id))
    from public.venues v
    join public.cities ci on ci.id = v.city_id
    left join public.accounts a on a.id = v.created_by
    left join auth.users u on u.id = v.created_by
    where v.status = 'pending'

    union all
    -- Name changes on verified profiles
    select 'names', n.id, n.created_at, coalesce(n.old_name, '?') || ' → ' || n.name,
           coalesce(a.display_name, u.email, 'Unknown'),
           case when n.comedian_id is not null then 'comedian' else 'group' end,
           jsonb_build_object('kind', case when n.comedian_id is not null then 'comedian' else 'group' end,
                              'old_name', n.old_name, 'name', n.name, 'old_name_ar', n.old_name_ar, 'name_ar', n.name_ar,
                              'slug', coalesce(c.slug, g.slug), 'requested_by', coalesce(a.display_name, u.email))
    from public.profile_name_changes n
    left join public.comedians c on c.id = n.comedian_id
    left join public.comedy_groups g on g.id = n.group_id
    left join public.accounts a on a.id = n.requested_by
    left join auth.users u on u.id = n.requested_by
    where n.status = 'pending'
  )
  select coalesce(jsonb_agg(jsonb_build_object('type', type, 'id', id, 'created_at', created_at, 'title', title, 'sub', sub, 'flag', flag, 'detail', detail)
                            order by created_at nulls last), '[]'::jsonb)
  into v_pending
  from (select * from items order by created_at nulls last limit 300) i;

  -- Done: the latest decided claims and name changes.
  select coalesce(jsonb_agg(d order by (d ->> 'decided_at') desc), '[]'::jsonb)
  into v_done
  from (select d from (
    select jsonb_build_object('type', 'claims', 'id', r.id, 'title', coalesce(c.name, g.name, vc.name), 'sub', coalesce(a.display_name, 'Unknown'),
                              'status', r.status, 'decided_at', r.decided_at, 'reason', r.decision_reason) as d
    from public.access_requests r
    left join public.comedians c on c.id = r.comedian_id
    left join public.comedy_groups g on g.id = r.group_id
    left join public.venues vc on vc.id = r.venue_id
    left join public.accounts a on a.id = r.account_id
    where r.type = 'claim' and r.status in ('approved', 'rejected') and r.decided_at is not null
    union all
    select jsonb_build_object('type', 'names', 'id', n.id, 'title', coalesce(n.old_name, '?') || ' → ' || n.name, 'sub', coalesce(a.display_name, 'Unknown'),
                              'status', n.status, 'decided_at', n.decided_at, 'reason', n.decision_reason)
    from public.profile_name_changes n
    left join public.accounts a on a.id = n.requested_by
    where n.status in ('approved', 'rejected') and n.decided_at is not null
  ) u order by (d ->> 'decided_at') desc limit 50) x;

  return jsonb_build_object('pending', v_pending, 'done', v_done);
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_account(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        select jsonb_agg(jsonb_build_object('name', coalesce(c.name, g.name, vc.name), 'kind', case when r.comedian_id is not null then 'comedian' when r.group_id is not null then 'group' else 'venue' end,
                                            'method', r.proof_method, 'status', r.status, 'created_at', r.created_at)
                         order by r.created_at desc)
        from public.access_requests r
        left join public.comedians c on c.id = r.comedian_id
        left join public.comedy_groups g on g.id = r.group_id
        left join public.venues vc on vc.id = r.venue_id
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
$function$;

CREATE OR REPLACE FUNCTION private.admin_account_row(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      select jsonb_agg(jsonb_build_object('access_id', pa.id, 'profile_id', coalesce(pa.comedian_id, pa.group_id, pa.venue_id),
                                          'name', coalesce(c.name, g.name, v.name),
                                          'kind', case when pa.comedian_id is not null then 'comedian' when pa.group_id is not null then 'group' else 'venue' end,
                                          'slug', coalesce(c.slug, g.slug, v.slug), 'role', pa.role, 'via_team', pa.via_dashboard_member_id is not null)
                       order by pa.role, lower(coalesce(c.name, g.name, v.name)))
      from public.profile_access pa
      left join public.comedians c on c.id = pa.comedian_id
      left join public.comedy_groups g on g.id = pa.group_id
      left join public.venues v on v.id = pa.venue_id
      where pa.account_id = a.id and pa.status = 'active'), '[]'::jsonb))
  from public.accounts a
  left join auth.users u on u.id = a.id
  where a.id = p_id;
$function$;
