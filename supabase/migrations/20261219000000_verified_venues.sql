-- Verified seal (Dina, 2026-12-19): pages whose managers came through an approved claim
-- show a yellow seal next to their name everywhere on the site.
--
-- 1. Venues get the same verified switch as comedians and groups.
-- 2. Approving a claim with "verify" ticked now also verifies a venue.
-- 3. Pages that already have an approved claim are verified (Dina: "account managers with
--    approved claims should appear as verified").

-- 1. The switch. Only the super admin sets it: venue managers update their venue through
--    functions that never touch it, and a new venue suggested by an account starts unverified.
alter table public.venues add column if not exists verified boolean not null default false;

create or replace function private.guard_venue_verified()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Same rule as comedians and groups: anyone but the super admin (or the SQL editor) starts unverified.
  if private.is_restricted_user() then
    new.verified := false;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_venue_verified on public.venues;
create trigger guard_venue_verified before insert on public.venues
  for each row execute function private.guard_venue_verified();

-- 2. Claim approval verifies venues too.
do $$
declare
  v_old text;
  v_new text;
begin
  select pg_get_functiondef('public.admin_decide_claim(uuid, text, boolean, text, text)'::regprocedure) into v_old;
  if position('update public.venues set verified = true' in v_old) > 0 then
    return;
  end if;
  v_new := replace(v_old,
    'update public.comedy_groups set verified = true where id = v_r.group_id;',
    'update public.comedy_groups set verified = true where id = v_r.group_id;
    update public.venues set verified = true where id = v_r.venue_id;');
  if v_new = v_old then
    raise exception 'verified_venues: admin_decide_claim did not change';
  end if;
  execute v_new;
end;
$$;

-- 3. Pages with an approved claim are verified now.
update public.comedians c set verified = true
where not c.verified
  and exists (select 1 from public.access_requests r where r.type = 'claim' and r.status = 'approved' and r.comedian_id = c.id);
update public.comedy_groups g set verified = true
where not g.verified
  and exists (select 1 from public.access_requests r where r.type = 'claim' and r.status = 'approved' and r.group_id = g.id);
update public.venues v set verified = true
where not v.verified
  and exists (select 1 from public.access_requests r where r.type = 'claim' and r.status = 'approved' and r.venue_id = v.id);
