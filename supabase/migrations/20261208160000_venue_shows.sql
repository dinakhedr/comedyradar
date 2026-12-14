-- Venue Managers add shows at their venue (roles plan 3b-2, Dina 8 Dec 2026).
-- * A venue Manager adds a show at their own venue with any comedian or group on Comedy Radar.
--   The show is always pending until the super admin approves it (guard_show already does this:
--   the venue Manager manages no verified performer of it).
-- * Venue and city of such a show stay those of the venue.
-- * After approval the venue Manager's edits go live at once, but the show is flagged for the
--   super admin (Review queue > Edited shows) until she marks it as checked.
-- Run 20261208150000_show_archived.sql first.

alter table public.shows
  add column added_by_venue_id uuid references public.venues(id) on delete set null,
  add column edit_flagged_at timestamptz,
  add column edit_flag_since timestamptz,
  add column edit_flagged_by uuid references public.accounts(id) on delete set null,
  add column edit_flag_fields text[];
create index on public.shows (added_by_venue_id);
create index on public.shows (edit_flagged_by);
create index shows_edit_flagged on public.shows (edit_flagged_at) where edit_flagged_at is not null;

-- A performer nobody manages, on a show the signed-in venue Manager added at their venue.
create or replace function private.venue_show_open_performer(p_show uuid, p_comedian uuid, p_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shows s
    where s.id = p_show and s.added_by_venue_id is not null and private.can_manage_venue(s.added_by_venue_id)
  )
  and not exists (
    select 1 from public.profile_access pa
    where pa.status = 'active' and pa.role = 'manager'
      and (pa.comedian_id = p_comedian or pa.group_id = p_group)
  );
$$;

create or replace function private.guard_venue_show()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_city uuid;
  v_fields text[];
begin
  if not private.is_restricted_user() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.edit_flagged_at := null;
    new.edit_flag_since := null;
    new.edit_flagged_by := null;
    new.edit_flag_fields := null;
    if new.added_by_venue_id is not null then
      if not private.can_manage_venue(new.added_by_venue_id) then
        raise exception 'Only the venue''s Manager can add shows for it' using errcode = '42501';
      end if;
      select city_id into v_city from public.venues where id = new.added_by_venue_id;
      new.venue_id := new.added_by_venue_id;
      new.city_id := v_city;
    end if;
    return new;
  end if;

  -- Only the super admin changes these.
  new.added_by_venue_id := old.added_by_venue_id;
  new.edit_flagged_at := old.edit_flagged_at;
  new.edit_flag_since := old.edit_flag_since;
  new.edit_flagged_by := old.edit_flagged_by;
  new.edit_flag_fields := old.edit_flag_fields;

  if old.added_by_venue_id is null then
    return new;
  end if;
  -- A venue show stays at its venue.
  new.venue_id := old.venue_id;
  new.city_id := old.city_id;

  -- Changed after approval: live at once, flagged for the super admin.
  if old.status in ('published', 'sold_out', 'cancelled', 'archived') then
    select array_agg(k order by k) into v_fields
    from jsonb_object_keys(to_jsonb(new)) k
    where k not in ('updated_at', 'updated_by', 'created_at', 'created_by', 'signal', 'signal_request',
                    'on_homepage', 'equal_lineup', 'zone', 'market_country_id', 'source_type', 'source_url',
                    'added_by_venue_id', 'edit_flagged_at', 'edit_flag_since', 'edit_flagged_by', 'edit_flag_fields')
      and (to_jsonb(old) -> k) is distinct from (to_jsonb(new) -> k);
    if v_fields is not null then
      new.edit_flagged_at := now();
      new.edit_flag_since := coalesce(old.edit_flag_since, now());
      new.edit_flagged_by := (select auth.uid());
      new.edit_flag_fields := (select array_agg(distinct f order by f) from unnest(coalesce(old.edit_flag_fields, '{}') || v_fields) f);
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_venue_show
  before insert or update on public.shows
  for each row execute function private.guard_venue_show();

-- Super admin: "Mark as checked" on an edited show.
create or replace function public.admin_clear_show_flag(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  update public.shows
     set edit_flagged_at = null, edit_flag_since = null, edit_flagged_by = null, edit_flag_fields = null
   where id = p_id and edit_flagged_at is not null;
  return case when found then 'ok' else 'not_found' end;
end;
$$;

revoke all on function private.venue_show_open_performer(uuid, uuid, uuid), private.guard_venue_show(),
  public.admin_clear_show_flag(uuid) from public;
grant execute on function private.venue_show_open_performer(uuid, uuid, uuid), private.guard_venue_show()
  to anon, authenticated, service_role;
grant execute on function public.admin_clear_show_flag(uuid) to authenticated;

-- Venue performers nobody manages are listed at once on a venue Manager's show.
CREATE OR REPLACE FUNCTION private.guard_link_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_can_accept boolean;
begin
  if not private.is_restricted_user() then
    return new;
  end if;

  if tg_table_name = 'show_performers' then
    v_can_accept := private.can_manage(new.comedian_id, new.group_id);
  else
    v_can_accept := private.is_comedian_admin(new.comedian_id);
  end if;

  if tg_op = 'INSERT' then
    -- A venue Manager's show: comedians and groups nobody manages are listed at once
    -- (the show itself waits for review); those with a Manager are asked first.
    if not v_can_accept
       and not (tg_table_name = 'show_performers' and private.venue_show_open_performer(new.show_id, new.comedian_id, new.group_id)) then
      new.link_status := 'pending';
    end if;
  elsif new.link_status = 'accepted' and old.link_status <> 'accepted' and not v_can_accept then
    raise exception 'Only an admin of the tagged profile can accept this link'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

-- Venue Managers upload show posters into posters/venue/<venue id>/.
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
            when 'venue'    then private.can_manage_venue(private.try_uuid((storage.foldername(p_name))[2]))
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

-- Review queue: Edited shows.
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

    union all
    -- Live venue shows changed by their venue Manager after approval (Dina, 8 Dec 2026):
    -- the change is already live; the super admin checks it and marks it as checked.
    select 'edits', s.id, s.edit_flag_since, s.title,
           coalesce(a.display_name, u.email, 'Unknown'),
           'Changed: ' || array_to_string(s.edit_flag_fields, ', '),
           jsonb_build_object(
             'title', s.title, 'slug', s.slug, 'starts_at', s.starts_at, 'status', s.status,
             'venue', v.name, 'city', ci.name, 'fields', to_jsonb(s.edit_flag_fields),
             'edited_by', coalesce(a.display_name, u.email), 'edited_at', s.edit_flagged_at,
             'changes', coalesce((
               select jsonb_agg(jsonb_build_object('at', l.created_at, 'changes', l.details -> 'changes') order by l.created_at)
               from public.activity_log l
               where l.entity_type = 'show' and l.entity_id = s.id and l.created_at >= s.edit_flag_since
                 and l.account_id is distinct from null and l.details -> 'changes' is not null
                 and jsonb_typeof(l.details -> 'changes') = 'object'), '[]'::jsonb))
    from public.shows s
    left join public.venues v on v.id = s.venue_id
    left join public.cities ci on ci.id = s.city_id
    left join public.accounts a on a.id = s.edit_flagged_by
    left join auth.users u on u.id = s.edit_flagged_by
    where s.edit_flagged_at is not null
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

-- Admin > Shows: Archived is a status the super admin can pick too.
CREATE OR REPLACE FUNCTION public.admin_set_show_status(p_ids uuid[], p_status text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_n int;
begin
  if not private.is_super_admin() or p_status not in ('draft', 'pending', 'published', 'sold_out', 'cancelled', 'archived') then
    return 0;
  end if;
  update public.shows
  set status = p_status::public.show_status, updated_by = (select auth.uid())
  where id = any(p_ids);
  get diagnostics v_n = row_count;
  return v_n;
end;
$function$;
