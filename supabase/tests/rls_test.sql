-- Tests for the security rules and triggers. Run on a LOCAL test database
-- (see supabase/tests/README.md). Everything runs in one transaction and is
-- rolled back at the end. Any failed check stops the script with an error.

begin;

create or replace function pg_temp.check(ok boolean, msg text) returns void
language plpgsql as $$
begin
  if not coalesce(ok, false) then
    raise exception 'FAILED: %', msg;
  end if;
  raise notice 'ok - %', msg;
end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated;

-- Users: A (comedian), B (other comedian), S (super admin)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test', '{"full_name":"User A","account_type":"comedian"}'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test', '{"full_name":"User B","account_type":"manager"}'),
  ('00000000-0000-0000-0000-00000000000c', 's@test', '{"full_name":"Super"}');
update public.accounts set is_super_admin = true where id = '00000000-0000-0000-0000-00000000000c';

select pg_temp.check((select count(*) = 3 from public.accounts), 'sign-up creates an account row');
select pg_temp.check(private.account_role('00000000-0000-0000-0000-00000000000b') = 'member',
                     'a new sign-up with no pages is a member');

-- Locations (as the database owner). The starting list from the migrations is
-- replaced by fixed test rows (the whole test is rolled back).
delete from public.cities;
delete from public.countries;
insert into public.countries (id, code, name, region, is_market) values
  ('10000000-0000-0000-0000-000000000001', 'EG', 'Egypt', 'Egypt', true);
insert into public.cities (id, country_id, name, slug) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Cairo', 'cairo');

-- ---------------------------------------------------------------- user A
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

insert into public.comedians (id, name, slug, status, verified, seeded)
values ('30000000-0000-0000-0000-00000000000a', 'Comic A', 'comic-a', 'published', true, true);

select pg_temp.check((select status = 'pending' and not verified and not seeded
                      from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
                     'new profile is pending, not verified, not seeded');
select pg_temp.check((select role = 'manager' from public.profile_access
                      where comedian_id = '30000000-0000-0000-0000-00000000000a'
                        and account_id = '00000000-0000-0000-0000-00000000000a'),
                     'creator becomes profile admin');

do $$ begin
  insert into public.countries (code, name) values ('XX', 'Nope');
  raise exception 'FAILED: normal user inserted a country';
exception when insufficient_privilege then
  raise notice 'ok - normal user cannot add countries';
end $$;

update public.accounts set is_super_admin = true, is_suspended = true
where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select not is_super_admin and not is_suspended from public.accounts
                      where id = '00000000-0000-0000-0000-00000000000a'),
                     'user cannot make themselves super admin');

update public.comedians set status = 'published', verified = true where id = '30000000-0000-0000-0000-00000000000a';
select pg_temp.check((select status = 'pending' and not verified from public.comedians
                      where id = '30000000-0000-0000-0000-00000000000a'),
                     'user cannot publish or verify their own profile');

do $$ begin
  delete from public.profile_access where comedian_id = '30000000-0000-0000-0000-00000000000a';
  raise exception 'FAILED: last admin removed';
exception when insufficient_privilege then
  raise notice 'ok - profile keeps at least one admin';
end $$;

-- ---------------------------------------------------------------- anon
reset role;
set local role anon;
set local request.jwt.claim.sub = '';
select pg_temp.check((select count(*) = 0 from public.comedians), 'anon cannot see unpublished profiles');

-- ---------------------------------------------------------------- super admin
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check(public.admin_overview() is null, 'the admin overview needs 2-step verification');
select pg_temp.check(not private.is_super_admin() and not exists (select 1 from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
                     'a super admin without 2-step verification has no super admin rights');
set local request.jwt.claim.aal = 'aal2';
update public.comedians set status = 'published' where id = '30000000-0000-0000-0000-00000000000a';
select pg_temp.check((select status = 'published' from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
                     'super admin publishes a profile');
select pg_temp.check((select (public.admin_overview() ->> 'profiles')::int >= 1), 'the super admin sees the admin overview');
set local request.jwt.claim.aal = '';

-- ---------------------------------------------------------------- user A adds a show
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

insert into public.shows (id, slug, title, starts_at, city_id, zone, market_country_id, status, signal)
values ('40000000-0000-0000-0000-000000000001', 'show-1', 'Show One', now() + interval '3 days',
        '20000000-0000-0000-0000-000000000001', 'local', '10000000-0000-0000-0000-000000000001', 'published', 'strong');
select pg_temp.check((select status = 'pending' and signal = 'new' and source_type = 'creator'
                      from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'new show is pending, signal new, source creator');

insert into public.show_performers (show_id, comedian_id)
values ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-00000000000a');
select pg_temp.check((select link_status = 'accepted' from public.show_performers
                      where show_id = '40000000-0000-0000-0000-000000000001'),
                     'own profile on a show is accepted');

update public.shows set status = 'published' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check((select status = 'pending' from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'unverified profile cannot publish a show');

-- ---------------------------------------------------------------- super verifies
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.comedians set verified = true where id = '30000000-0000-0000-0000-00000000000a';
set local request.jwt.claim.aal = '';

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.shows set status = 'published', signal = 'strong' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check((select status = 'published' and signal = 'new' from public.shows
                      where id = '40000000-0000-0000-0000-000000000001'),
                     'verified profile publishes instantly; signal stays for the super admin');

-- ---------------------------------------------------------------- user B
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.comedians (id, name, slug) values ('30000000-0000-0000-0000-00000000000b', 'Comic B', 'comic-b');

update public.shows set title = 'Hacked' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check((select title = 'Show One' from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'another account cannot edit the show');

-- A tags B in the lineup: pending until B accepts
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.show_performers (id, show_id, comedian_id, billing_order)
values ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001',
        '30000000-0000-0000-0000-00000000000b', 2);
select pg_temp.check((select link_status = 'pending' from public.show_performers
                      where id = '50000000-0000-0000-0000-000000000001'),
                     'tagging a profile you do not manage is pending');
do $$ begin
  update public.show_performers set link_status = 'accepted' where id = '50000000-0000-0000-0000-000000000001';
  raise exception 'FAILED: tagger accepted the tag';
exception when insufficient_privilege then
  raise notice 'ok - only the tagged profile can accept';
end $$;

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.show_performers set link_status = 'accepted' where id = '50000000-0000-0000-0000-000000000001';
select pg_temp.check((select link_status = 'accepted' from public.show_performers
                      where id = '50000000-0000-0000-0000-000000000001'),
                     'tagged profile admin accepts');

-- Special guest flag: only the super admin stars a lineup comedian.
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.show_performers set is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.show_performers set is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select not is_special_guest from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the show manager and the tagged comedian cannot mark a special guest');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.show_performers set is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select is_special_guest from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the super admin marks a special guest');
set local request.jwt.claim.aal = '';

-- Opening act flag: only the super admin sets it, and never together with special guest.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.show_performers set is_special_guest = false, is_opening_act = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select is_special_guest and not is_opening_act from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the show manager cannot mark an opening act');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.show_performers set is_special_guest = false, is_opening_act = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select is_opening_act and not is_special_guest from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the super admin marks an opening act');
do $$
begin
  update public.show_performers set is_special_guest = true, is_opening_act = true
   where id = '50000000-0000-0000-0000-000000000001';
  raise exception 'FAIL: a comedian cannot be both special guest and opening act';
exception when check_violation then
  raise notice 'ok - a comedian cannot be both special guest and opening act';
end $$;
update public.show_performers set is_opening_act = false, is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
set local request.jwt.claim.aal = '';

-- Host flag: only the super admin sets it, and never together with another role.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.show_performers set is_special_guest = false, is_host = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select is_special_guest and not is_host from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the show manager cannot mark a host');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.show_performers set is_special_guest = false, is_host = true where id = '50000000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check((select is_host and not is_special_guest from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
                     'the super admin marks a host');
do $$
begin
  update public.show_performers set is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
  raise exception 'FAIL: a host cannot also be a special guest';
exception when check_violation then
  raise notice 'ok - a host cannot also be a special guest';
end $$;
update public.show_performers set is_host = false, is_special_guest = true where id = '50000000-0000-0000-0000-000000000001';
set local request.jwt.claim.aal = '';

-- "Show all comedians equally": only the super admin ticks it.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.shows set equal_lineup = true
 where id = (select show_id from public.show_performers where id = '50000000-0000-0000-0000-000000000001');
reset role;
select pg_temp.check((select not s.equal_lineup from public.shows s join public.show_performers sp on sp.show_id = s.id
                      where sp.id = '50000000-0000-0000-0000-000000000001'),
                     'the show manager cannot tick show all comedians equally');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.shows set equal_lineup = true
 where id = (select show_id from public.show_performers where id = '50000000-0000-0000-0000-000000000001');
reset role;
select pg_temp.check((select s.equal_lineup from public.shows s join public.show_performers sp on sp.show_id = s.id
                      where sp.id = '50000000-0000-0000-0000-000000000001'),
                     'the super admin ticks show all comedians equally');
set local request.jwt.claim.aal = '';

-- ---------------------------------------------------------------- dashboard team
-- B is in A's dashboard team with "All profiles · Moderator" (set up as the
-- database owner; through the API a membership only starts from an accepted
-- invitation, tested further down).
reset role;
insert into public.dashboard_members (id, owner_account_id, member_account_id, scope, all_role, status)
values ('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
        '00000000-0000-0000-0000-00000000000b', 'all', 'moderator', 'active');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.shows set title = 'Show One (late show)' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check((select title = 'Show One (late show)' from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'team moderator (all profiles) can edit shows');
update public.comedians set bio = 'changed by moderator' where id = '30000000-0000-0000-0000-00000000000a';
select pg_temp.check((select bio is null from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
                     'team moderator cannot edit the profile');

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.dashboard_members set status = 'removed' where id = '70000000-0000-0000-0000-000000000001';

reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
-- (B is still in the lineup, so B can still edit this show as a performer;
--  what must go is B's access to A's profile.)
select pg_temp.check(not private.can_manage_comedian('30000000-0000-0000-0000-00000000000a'),
                     'removed team member loses access to the profile immediately');

-- ---------------------------------------------------------------- show on homepage flag
reset role;
select pg_temp.check((select on_homepage from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'a new show is on the homepage by default');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.shows set on_homepage = false where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check((select on_homepage from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'a creator cannot take a show off the homepage');
select pg_temp.check(public.admin_set_show_homepage('40000000-0000-0000-0000-000000000001', false) = 0,
                     'only the super admin can use the homepage switch');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_set_show_homepage('40000000-0000-0000-0000-000000000001', false) = 1,
                     'the super admin uses the homepage switch');
select pg_temp.check((select not on_homepage from public.shows where id = '40000000-0000-0000-0000-000000000001'),
                     'the super admin takes a show off the homepage');
select pg_temp.check((select (r -> 'rows' -> 0 ->> 'on_homepage')::boolean = false
                      from (select public.admin_shows('', '', '', null, 'all', '') r) x),
                     'the admin list shows the homepage flag');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', null, '30000000-0000-0000-0000-00000000000a', 'all', '') -> 'rows') = 1,
                     'the admin list filters by comedian');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', null, '30000000-0000-0000-0000-0000000000ff', 'all', '') -> 'rows') = 0,
                     'a comedian with no shows gives an empty admin list');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', array['20000000-0000-0000-0000-000000000001']::uuid[], null, 'all', '') -> 'rows') = 1,
                     'the admin list filters by a list of cities');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', array['20000000-0000-0000-0000-0000000000ff']::uuid[], null, 'all', '') -> 'rows') = 0,
                     'cities with no shows give an empty admin list');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', '{}'::uuid[], null, 'all', '') -> 'rows') = 1,
                     'no cities ticked means all cities');
select pg_temp.check((select bool_or(c ->> 'name' = 'Comic A') from jsonb_array_elements(
                        public.admin_shows('', '', '', null, null, 'all', '') -> 'comedians') c),
                     'the admin list gives the comedians menu');
select pg_temp.check((select (c ->> 'country') = 'Egypt' from jsonb_array_elements(
                        public.admin_shows('', '', '', null, null, 'all', '') -> 'cities') c limit 1),
                     'the cities menu knows each city''s country');
reset role;
insert into public.comedy_groups (id, name, slug) values ('60000000-0000-0000-0000-0000000000c1', 'Club Test', 'club-test');
insert into public.show_performers (show_id, group_id, billing_order)
values ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-0000000000c1', 9);
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select bool_or(c ->> 'name' = 'Club Test' and c ->> 'kind' = 'group') from jsonb_array_elements(
                        public.admin_shows('', '', '', null, null, 'all', '') -> 'comedians') c),
                     'the comedians menu also lists groups');
select pg_temp.check(jsonb_array_length(public.admin_shows('', '', '', null, '60000000-0000-0000-0000-0000000000c1', 'all', '') -> 'rows') = 1,
                     'the admin list filters by group');
reset role;
delete from public.show_performers where group_id = '60000000-0000-0000-0000-0000000000c1';
delete from public.comedy_groups where id = '60000000-0000-0000-0000-0000000000c1';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select public.admin_set_show_homepage('40000000-0000-0000-0000-000000000001', true);
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- spotlight + views as anon
reset role;
insert into public.spotlight_placements (show_id, ends_at, priority)
values ('40000000-0000-0000-0000-000000000001', now() + interval '2 days', 10);

set local role anon;
set local request.jwt.claim.sub = '';
select pg_temp.check((select count(*) = 1 from public.v_upcoming_shows), 'anon sees the published show');
select pg_temp.check((select headliner_name = 'Comic A' and city_slug = 'cairo' and display_signal = 'new'
                      from public.v_upcoming_shows), 'view returns headliner, city and signal');
select pg_temp.check((select performer_count = 1 from public.v_upcoming_shows),
                     'unpublished tagged profile is not shown as a performer');
select pg_temp.check((select on_homepage from public.v_upcoming_shows), 'the public list carries the homepage flag');
select pg_temp.check((select count(*) = 1 from public.v_spotlight), 'anon sees the active spotlight placement');
do $$ begin
  perform * from public.profile_access;
  raise exception 'FAILED: anon read profile access';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read profile access';
end $$;

-- Newsletter: only through newsletter_subscribe(), never a direct insert.
do $$ begin
  insert into public.newsletter_subscribers (email) values ('direct@test.com');
  raise exception 'FAILED: anon inserted a subscriber directly';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot insert subscribers directly';
end $$;
select pg_temp.check(public.newsletter_subscribe(' Fan@Test.com ', 'h1') = 'ok', 'newsletter sign-up works');
select pg_temp.check(public.newsletter_subscribe('fan@test.com', 'h1') = 'ok', 'repeat sign-up looks the same');
select pg_temp.check(public.newsletter_subscribe('not-an-email', 'h1') = 'invalid', 'newsletter rejects a bad email');
select pg_temp.check(public.newsletter_subscribe('a@test.com', 'h1') = 'ok', 'third attempt is fine');
select pg_temp.check(public.newsletter_subscribe('b@test.com', 'h1') = 'ok', 'fourth attempt is fine');
select pg_temp.check(public.newsletter_subscribe('c@test.com', 'h1') = 'ok', 'fifth attempt is fine');
select pg_temp.check(public.newsletter_subscribe('d@test.com', 'h1') = 'slow_down', 'newsletter limits one visitor');
select pg_temp.check(public.newsletter_subscribe('d@test.com', 'h2') = 'ok', 'another visitor can still sign up');
do $$ begin
  perform * from public.newsletter_subscribers;
  raise exception 'FAILED: anon read subscribers';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read subscribers';
end $$;

-- Tour view
reset role;
insert into public.tours (id, slug, name, comedian_id, status)
values ('60000000-0000-0000-0000-000000000001', 'tour-a', 'Tour A', '30000000-0000-0000-0000-00000000000a', 'published');
update public.shows set tour_id = '60000000-0000-0000-0000-000000000001' where id = '40000000-0000-0000-0000-000000000001';
set local role anon;
select pg_temp.check((select show_count = 1 and upcoming_count = 1 and cities = array['Cairo'] from public.v_tours),
                     'tour view counts shows and cities');
select pg_temp.check((select count(*) = 1 from public.v_comedian_shows), 'comedian shows view');

-- Search (runs as anon: only published things can be found)
set local role anon;
select pg_temp.check((select count(*) = 1 from public.search_radar('comic') where kind = 'comedian'),
                     'search finds the published comedian only');
select pg_temp.check((select score = 1 from public.search_radar('COMICA') where kind = 'comedian'),
                     'search ignores case and spaces');
select pg_temp.check((select count(*) = 1 from public.search_radar('comuc a') where kind = 'comedian'),
                     'search survives a typo');
select pg_temp.check((select count(*) = 1 from public.search_radar('late show') where kind = 'show'),
                     'search finds an upcoming show by title');
select pg_temp.check((select count(*) = 1 from public.search_radar('tour a') where kind = 'tour'),
                     'search finds a published tour');
select pg_temp.check((select count(*) = 0 from public.search_radar('a')), 'one-letter search returns nothing');
select pg_temp.check((select count(*) = 0 from public.search_radar('zzqqxx')), 'no match returns nothing');

reset role;
select pg_temp.check((select count(*) > 0 from public.activity_log), 'activity is logged');

-- Group styles and performing language accept only the approved values.
insert into public.comedy_groups (name, slug, styles, performing_language)
values ('Style Test', 'style-test', array['improv', 'stand-up'], 'bilingual');
select pg_temp.check((select styles = array['improv', 'stand-up'] from public.comedy_groups where slug = 'style-test'),
  'a group keeps its styles');
do $$ begin
  update public.comedy_groups set styles = array['mime'] where slug = 'style-test';
  raise exception 'FAILED: unknown style saved';
exception when check_violation then
  raise notice 'ok - unknown styles are refused';
end $$;
do $$ begin
  update public.comedy_groups set performing_language = 'french' where slug = 'style-test';
  raise exception 'FAILED: unknown language saved';
exception when check_violation then
  raise notice 'ok - unknown performing languages are refused';
end $$;

-- Page views and ticket clicks (dashboard part 1).
update public.comedy_groups set status = 'published' where slug = 'style-test';
insert into public.profile_access (account_id, group_id, role)
select '00000000-0000-0000-0000-00000000000a', id, 'manager' from public.comedy_groups where slug = 'style-test';

set local role anon;
select public.record_page_stat('group_view', (select id from public.comedy_groups where slug = 'style-test'));
select public.record_page_stat('group_view', (select id from public.comedy_groups where slug = 'style-test'));
select public.record_page_stat('comedian_view', '30000000-0000-0000-0000-0000000000ff'); -- no such profile
select public.record_page_stat('bogus', '30000000-0000-0000-0000-00000000000a');
do $$ begin
  perform 1 from public.page_stats;
  raise exception 'FAILED: anon read page stats';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read page stats';
end $$;
reset role;
select pg_temp.check((select count(*) = 1 and sum(count) = 2 from public.page_stats),
  'views are counted per day, only for public pages');

-- Club flag: only the super admin marks a group as a comedy club.
select pg_temp.check((select not is_club from public.comedy_groups where slug = 'style-test'),
  'a new group is not a club');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.comedy_groups set is_club = true where slug = 'style-test';
reset role;
select pg_temp.check((select not is_club from public.comedy_groups where slug = 'style-test'),
  'a group admin cannot make the group a club');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.comedy_groups set is_club = true where slug = 'style-test';
reset role;
select pg_temp.check((select is_club from public.comedy_groups where slug = 'style-test'),
  'the super admin marks a group as a club');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.comedy_groups set bio = 'club bio' where slug = 'style-test';
reset role;
select pg_temp.check((select is_club and bio = 'club bio' from public.comedy_groups where slug = 'style-test'),
  'a group admin edit keeps the club flag');

-- Show organiser flag (Dina, 2026-12-08): only the super admin sets it; never both club and organiser.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.comedy_groups set is_organiser = true, is_club = false where slug = 'style-test';
reset role;
select pg_temp.check((select is_club and not is_organiser from public.comedy_groups where slug = 'style-test'),
  'a group admin cannot make the group a show organiser');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.comedy_groups set is_organiser = true, is_club = false where slug = 'style-test';
reset role;
select pg_temp.check((select is_organiser and not is_club from public.comedy_groups where slug = 'style-test'),
  'the super admin marks a group as a show organiser');
savepoint both_flags;
do $$ begin
  update public.comedy_groups set is_club = true where slug = 'style-test';
  raise exception 'both flags allowed';
exception when check_violation then null;
end $$;
release savepoint both_flags;
select pg_temp.check(true, 'a group cannot be both a club and a show organiser');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select total = 2 from public.my_page_stats(current_date - 30) where kind = 'group_view'),
  'a profile admin sees the views of their pages');
select pg_temp.check((select count(*) = 2 from public.my_profiles()),
  'my_profiles lists the comedian and the group the account manages');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) = 0 from public.my_page_stats(current_date - 30)),
  'other accounts do not see those views');
reset role;

-- Create or claim a profile (dashboard part 2).
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) >= 1 from public.find_profiles('style tst') where kind = 'group'),
  'find_profiles finds a published group by a misspelled name');
insert into public.access_requests (type, account_id, group_id, relation, proof_method)
select 'claim', '00000000-0000-0000-0000-00000000000b', id, 'manager', 'comedian_confirms'
from public.comedy_groups where slug = 'style-test';
select pg_temp.check((select confirm_token is not null from public.access_requests
                      where account_id = '00000000-0000-0000-0000-00000000000b' and type = 'claim'),
  'a claim gets a private confirmation link');
set local role anon;
select pg_temp.check((select not public.confirm_claim(gen_random_uuid(), 'Somebody')), 'a wrong link confirms nothing');
reset role;
select set_config('test.token', (select confirm_token::text from public.access_requests
  where account_id = '00000000-0000-0000-0000-00000000000b' and type = 'claim'), true);
set local role anon;
select pg_temp.check((select profile_name = 'Style Test' and not confirmed
                      from public.claim_to_confirm(current_setting('test.token')::uuid)),
  'the link shows which profile is claimed');
select pg_temp.check((select not public.confirm_claim(current_setting('test.token')::uuid, ' ')), 'a name is needed to confirm');
select pg_temp.check((select public.confirm_claim(current_setting('test.token')::uuid, 'Nour Hassan')), 'one tap confirms the claim');
select pg_temp.check((select not public.confirm_claim(current_setting('test.token')::uuid, 'Nour Hassan')), 'a claim is confirmed only once');
do $$ begin
  perform 1 from public.access_requests;
  raise exception 'FAILED: anon read claims';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read claims';
end $$;
reset role;
select pg_temp.check((select confirmed_by_name = 'Nour Hassan' and confirmed_at is not null from public.access_requests
                      where account_id = '00000000-0000-0000-0000-00000000000b' and type = 'claim'),
  'the confirmation keeps the name typed');

-- Edit a profile (dashboard part 3). Account A is admin of the group 'style-test'.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.comedy_groups set bio = 'New bio', name = 'Style Test Crew' where slug = 'style-test';
reset role;
select pg_temp.check((select name = 'Style Test Crew' and bio = 'New bio' from public.comedy_groups where slug = 'style-test'),
  'an unverified profile saves its new name straight away');
update public.comedy_groups set verified = true where slug = 'style-test';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.comedy_groups set name = 'Renamed Crew', name_ar = 'كرو' where slug = 'style-test';
update public.comedy_groups set name = 'Renamed Crew 2' where slug = 'style-test';
select pg_temp.check((select count(*) = 1 and min(name) = 'Renamed Crew 2' and min(old_name) = 'Style Test Crew'
                      from public.profile_name_changes where status = 'pending'),
  'a verified profile''s new name waits for review, one request at a time');
update public.comedy_groups set status = 'archived' where slug = 'style-test';
update public.comedy_groups set archive_requested_at = '2000-01-01' where slug = 'style-test';
select pg_temp.check((select count(*) = 1 and sum(jsonb_array_length(people)) = 1 from public.profile_panel(null,
                        (select id from public.comedy_groups where slug = 'style-test'))),
  'the side panel lists the people with access');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) = 0 from public.profile_panel(null, (select id from public.comedy_groups where slug = 'style-test'))),
  'other accounts get nothing from the side panel');
select pg_temp.check((select count(*) = 0 from public.profile_name_changes),
  'other accounts cannot see name change requests');
do $$ begin
  insert into public.profile_name_changes (group_id, name) select id, 'Hijack' from public.comedy_groups where slug = 'style-test';
  raise exception 'FAILED: an account wrote a name change directly';
exception when insufficient_privilege then
  raise notice 'ok - name changes are written only by the profile rules';
end $$;
reset role;
select pg_temp.check((select name = 'Style Test Crew' and status = 'published' and archive_requested_at > now() - interval '1 minute'
                      from public.comedy_groups where slug = 'style-test'),
  'the old name stays, the admin cannot archive, and "request archive" is dated now');

-- Team and access (dashboard part 6). Account A (admin of 'style-test') invites B.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.dashboard_members (owner_account_id, member_account_id, invite_email, scope, selected, status)
select '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', ' B@Test ', 'selected',
       jsonb_build_array(jsonb_build_object('kind', 'group', 'id', id, 'role', 'moderator')), 'active'
from public.comedy_groups where slug = 'style-test';
select pg_temp.check((select owner_account_id = '00000000-0000-0000-0000-00000000000a' and member_account_id is null
                             and status = 'invited' and invite_email = 'b@test' and expires_at > now() + interval '6 days'
                      from public.dashboard_members where invite_email = 'b@test'),
  'an invitation is always an open invitation from the owner, for a cleaned-up email');
do $$ begin
  update public.dashboard_members set status = 'active';
  raise exception 'FAILED: the owner activated an invitation';
exception when insufficient_privilege then
  raise notice 'ok - only the invited person can accept';
end $$;
select pg_temp.check((select count(*) = 1 and min(status) = 'invited' and min(token::text) is not null from public.my_team()),
  'the owner sees the invitation and its link');
create temp table t_invite on commit drop as select token from public.dashboard_members where invite_email = 'b@test';
grant select on t_invite to authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check(public.answer_team_invite((select token from t_invite), true) = 'wrong_email',
  'an invitation works only for the invited email');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select for_me and owner_name = 'User A' and jsonb_array_length(profiles) = 1 from public.team_invite((select token from t_invite))),
  'the invited person sees who invited them and to what');
select pg_temp.check((select count(*) = 1 from public.my_team_invites()), 'the invitation waits in the invited person''s requests');
select pg_temp.check(public.answer_team_invite((select token from t_invite), true) = 'ok', 'the invited person accepts');
select pg_temp.check((select private.can_manage_group(id) and not private.is_profile_admin(id, id)
                      from public.comedy_groups where slug = 'style-test'),
  'accepting gives the chosen role on the chosen profiles');
select pg_temp.check(public.answer_team_invite((select token from t_invite), true) = 'not_found', 'a link works once');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.dashboard_members set status = 'removed' where invite_email = 'b@test';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select not private.can_manage_group(id) from public.comedy_groups where slug = 'style-test'),
  'a removed team member loses access at once');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.dashboard_members (invite_email, scope, all_role) values ('b@test', 'all', 'moderator');
reset role;
update public.dashboard_members set expires_at = now() - interval '1 day' where status = 'invited';
create temp table t_invite2 on commit drop as select token from public.dashboard_members where status = 'invited';
grant select on t_invite2 to authenticated;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.answer_team_invite((select token from t_invite2), true) = 'expired',
  'an invitation expires after 7 days');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.dashboard_members set status = 'invited' where status = 'expired';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.answer_team_invite((select token from public.my_team_invites()), true) = 'ok', 'an invitation sent again can be accepted');
select pg_temp.check((select private.can_manage_group(id) from public.comedy_groups where slug = 'style-test'),
  'sending again gives 7 more days, and "all profiles" covers the owner''s profiles');
reset role;

-- ---------------------------------------------------------------- link requests (Requests page)
-- B's lineup tag on A's show is waiting again, with its request from A.
update public.show_performers set link_status = 'pending' where id = '50000000-0000-0000-0000-000000000001';
insert into public.link_requests (id, type, from_account_id, target_comedian_id, show_id)
values ('80000000-0000-0000-0000-000000000001', 'lineup_tag', '00000000-0000-0000-0000-00000000000a',
        '30000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select direction = 'sent' and show_title is not null and target_name = 'Comic B'
                      from public.my_link_requests() where id = '80000000-0000-0000-0000-000000000001'),
  'the sender sees the request under Sent, with names');
select pg_temp.check(public.answer_link_request('80000000-0000-0000-0000-000000000001', true) = 'forbidden',
  'the sender cannot accept their own request');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select direction = 'incoming' and status = 'pending'
                      from public.my_link_requests() where id = '80000000-0000-0000-0000-000000000001'),
  'the tagged profile admin sees it under Incoming');
select pg_temp.check(public.answer_link_request('80000000-0000-0000-0000-000000000001', true) = 'ok',
  'the tagged profile admin accepts');
select pg_temp.check((select link_status = 'accepted' from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
  'accepting a request shows the link');
select pg_temp.check((select status = 'accepted' and decided_at is not null from public.my_link_requests()
                      where id = '80000000-0000-0000-0000-000000000001'),
  'the answered request moves to history');
select pg_temp.check(public.answer_link_request('80000000-0000-0000-0000-000000000001', false) = 'not_found',
  'a request is answered once');
reset role;
update public.show_performers set link_status = 'pending' where id = '50000000-0000-0000-0000-000000000001';
insert into public.link_requests (id, type, from_account_id, target_comedian_id, show_id)
values ('80000000-0000-0000-0000-000000000002', 'lineup_tag', '00000000-0000-0000-0000-00000000000a',
        '30000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-000000000001');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.cancel_link_request('80000000-0000-0000-0000-000000000002') = 'not_found',
  'only the sender can cancel a request');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(public.cancel_link_request('80000000-0000-0000-0000-000000000002') = 'ok', 'the sender cancels');
select pg_temp.check(not exists (select 1 from public.show_performers where id = '50000000-0000-0000-0000-000000000001'),
  'cancelling takes the waiting tag off the lineup');
reset role;

-- ---------------------------------------------------------------- admin review queue
insert into public.access_requests (id, type, account_id, comedian_id, relation, proof_method, proof_value)
values ('90000000-0000-0000-0000-000000000001', 'claim', '00000000-0000-0000-0000-00000000000b',
        '30000000-0000-0000-0000-00000000000a', 'manager', 'official_dm', 'comica');
insert into public.profile_name_changes (id, comedian_id, name, old_name, requested_by)
values ('90000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-00000000000a', 'Comic A Renamed', 'Comic A',
        '00000000-0000-0000-0000-00000000000a');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_review_queue() is null
                     and public.admin_decide_claim('90000000-0000-0000-0000-000000000001', 'manager', true, null, null) = 'forbidden',
  'only the super admin sees and decides the review queue');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 2 from jsonb_array_elements(public.admin_review_queue() -> 'pending') i
                      where i ->> 'id' in ('90000000-0000-0000-0000-000000000001', '90000000-0000-0000-0000-000000000002')),
  'the review queue lists the claim and the name change');
select pg_temp.check(public.admin_decide_claim('90000000-0000-0000-0000-000000000001', 'moderator', false, 'Welcome', 'checked DM') = 'ok',
  'the super admin approves a claim');
select pg_temp.check(public.admin_decide_claim('90000000-0000-0000-0000-000000000001', 'reject', false, null, null) = 'not_found',
  'a claim is decided once');
select pg_temp.check(public.admin_decide_name_change('90000000-0000-0000-0000-000000000002', true, null) = 'ok', 'the super admin approves a name change');
select pg_temp.check((select name = 'Comic A Renamed' from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
  'an approved name change renames the profile');
select pg_temp.check((select count(*) >= 2 from jsonb_array_elements(public.admin_review_queue() -> 'done')), 'decided items move to Done');
set local request.jwt.claim.aal = '';
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select role = 'moderator' and status = 'active' from public.profile_access
                      where account_id = '00000000-0000-0000-0000-00000000000b' and comedian_id = '30000000-0000-0000-0000-00000000000a'),
  'an approved claim gives the chosen role');
reset role;

-- ---------------------------------------------------------------- admin profiles
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_profiles('all', '', '', '') is null
                     and public.admin_grant_access('comedian', '30000000-0000-0000-0000-00000000000a', 'b@test', 'manager') = 'forbidden',
  'only the super admin lists profiles and gives access');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select (public.admin_profiles('comedian', 'renamed', '', '') -> 'rows' -> 0 ->> 'slug') = 'comic-a'),
  'the super admin searches profiles by name');
select pg_temp.check(public.admin_grant_access('comedian', '30000000-0000-0000-0000-00000000000a', 'nobody@test', 'manager') = 'no_account',
  'access needs an existing account');
select pg_temp.check(public.admin_grant_access('comedian', '30000000-0000-0000-0000-00000000000a', 'B@test', 'manager') = 'ok',
  'the super admin gives access by email');
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_profile_access('comedian', '30000000-0000-0000-0000-00000000000a')) e
                      where e ->> 'email' = 'b@test' and e ->> 'role' = 'manager'),
  'the access list shows the new admin');
select pg_temp.check(public.admin_change_access((select id from public.profile_access
                       where account_id = '00000000-0000-0000-0000-00000000000b' and comedian_id = '30000000-0000-0000-0000-00000000000a'), 'remove') = 'ok',
  'the super admin removes access');
select pg_temp.check(public.admin_set_profile('comedian', '30000000-0000-0000-0000-00000000000a', 'archived', false) = 'ok', 'the super admin changes a profile status');
select pg_temp.check((select status = 'archived' and not verified from public.comedians where id = '30000000-0000-0000-0000-00000000000a'),
  'the super admin archives a profile and removes the verified badge');
select pg_temp.check((select count(*) = 0 from jsonb_array_elements(public.admin_profile_access('comedian', '30000000-0000-0000-0000-00000000000a')) e
                      where e ->> 'email' = 'b@test'),
  'removed access leaves the access list');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- admin shows and tours
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.shows set signal_request = 'strong' where id = '40000000-0000-0000-0000-000000000001';
select pg_temp.check(public.admin_shows('', '', '', null, 'upcoming') is null
                     and public.admin_shows('', '', '', null, null, 'upcoming', '') is null
                     and public.admin_set_show_signal(array['40000000-0000-0000-0000-000000000001'::uuid], 'strong') = 0
                     and public.admin_tours('', '') is null and public.admin_venues('', '') is null,
  'only the super admin lists shows and sets signals');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_shows('show one', '', '', null, 'upcoming') -> 'rows') r
                      where r ->> 'id' = '40000000-0000-0000-0000-000000000001'),
  'the super admin searches shows by title');
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_shows('', '', 'asked', null, 'all') -> 'rows') r
                      where r ->> 'signal_request' = 'strong'),
  'shows with a signal change request can be listed');
select pg_temp.check(public.admin_set_show_signal(array['40000000-0000-0000-0000-000000000001'::uuid], 'fading') = 1,
  'the super admin sets a signal');
select pg_temp.check((select signal = 'fading' and signal_request is null from public.shows where id = '40000000-0000-0000-0000-000000000001'),
  'setting a signal answers the signal change request');
select pg_temp.check(public.admin_set_ticket_link('40000000-0000-0000-0000-000000000001', 'javascript:alert(1)') = 'bad_url'
                     and public.admin_set_ticket_link('40000000-0000-0000-0000-000000000001', 'https://tickets.example.com/x') = 'ok',
  'ticket links must be web links');
select pg_temp.check(public.admin_set_show_status(array['40000000-0000-0000-0000-000000000001'::uuid], 'draft') = 1,
  'the super admin unpublishes a show');
select pg_temp.check((select status = 'draft' from public.shows where id = '40000000-0000-0000-0000-000000000001'),
  'an unpublished show is a draft');
select pg_temp.check(jsonb_typeof(public.admin_tours('', '')) = 'array' and jsonb_typeof(public.admin_podcasts('', '')) = 'array',
  'the super admin lists tours and podcasts');
select pg_temp.check(public.admin_set_content_status('tour', (select id from public.tours limit 1), 'archived') = 'ok'
                     and public.admin_set_content_status('nothing', gen_random_uuid(), 'archived') = 'not_found',
  'the super admin changes a tour status');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- admin accounts
insert into auth.sessions (user_id) values ('00000000-0000-0000-0000-00000000000b');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_accounts('', '', '') is null
                     and public.admin_account('00000000-0000-0000-0000-00000000000a') is null
                     and public.admin_account_action('00000000-0000-0000-0000-00000000000a', 'suspend') = 'forbidden',
  'only the super admin lists and suspends accounts');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_accounts('b@test', '', '') -> 'rows') r
                      where r ->> 'id' = '00000000-0000-0000-0000-00000000000b'),
  'the super admin finds an account by email');
select pg_temp.check((public.admin_account('00000000-0000-0000-0000-00000000000b') ->> 'email') = 'b@test',
  'the super admin opens one account');
select pg_temp.check(public.admin_account_action('00000000-0000-0000-0000-00000000000c', 'suspend') = 'protected',
  'a super admin cannot be suspended from the panel');
select pg_temp.check(public.admin_account_action('00000000-0000-0000-0000-00000000000b', 'suspend') = 'ok', 'the super admin suspends an account');
select pg_temp.check((select is_suspended from public.accounts where id = '00000000-0000-0000-0000-00000000000b'), 'a suspended account is marked');
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_accounts('', '', 'suspended') -> 'rows') r
                      where r ->> 'id' = '00000000-0000-0000-0000-00000000000b'),
  'suspended accounts can be listed');
select pg_temp.check(public.admin_account_action('00000000-0000-0000-0000-00000000000b', 'unsuspend') = 'ok', 'the super admin lifts a suspension');
set local request.jwt.claim.aal = '';
reset role;
select pg_temp.check((select count(*) = 0 from auth.sessions where user_id = '00000000-0000-0000-0000-00000000000b'),
  'suspending signs the account out of every device');
select pg_temp.check((select not is_suspended from public.accounts where id = '00000000-0000-0000-0000-00000000000b'), 'an unsuspended account works again');

-- ---------------------------------------------------------------- contact form
set local role anon;
select pg_temp.check(public.contact_send('Fan', 'not-an-email', 'fan', 'other', null, 'Hello there', 'c1') = 'invalid', 'a contact message needs a real email');
select pg_temp.check(public.contact_send('Fan', 'fan@test.com', 'boss', 'other', null, 'Hello there', 'c1') = 'invalid', 'a contact message needs a known sender type');
select pg_temp.check(public.contact_send('Fan', 'fan@test.com', 'fan', 'other', 'javascript:alert(1)', 'Hello there', 'c1') = 'invalid', 'a contact page link must be a web link');
select pg_temp.check(public.contact_send('Fan', 'Fan@Test.com', 'fan', 'wrong_detail', '/shows/x', 'The date is wrong', 'c1') = 'ok', 'a visitor sends a contact message');
select pg_temp.check(public.contact_send('Fan', 'fan@test.com', 'fan', 'other', null, 'Two', 'c1') = 'ok'
                     and public.contact_send('Fan', 'fan@test.com', 'fan', 'other', null, 'Three', 'c1') = 'ok'
                     and public.contact_send('Fan', 'fan@test.com', 'fan', 'other', null, 'Four', 'c1') = 'ok'
                     and public.contact_send('Fan', 'fan@test.com', 'fan', 'other', null, 'Five', 'c1') = 'ok'
                     and public.contact_send('Fan', 'fan@test.com', 'fan', 'other', null, 'Six', 'c1') = 'slow_down',
  'one visitor can send 5 messages an hour');
select pg_temp.check(not has_table_privilege('anon', 'public.contact_messages', 'select'), 'visitors cannot read contact messages');
reset role;
do $$ begin
  begin
    set local role anon;
    insert into public.contact_messages (name, email, message) values ('x', 'x@test.com', 'direct');
    raise exception 'direct insert worked';
  exception when insufficient_privilege then null;
  end;
  reset role;
end $$;
select pg_temp.check(true, 'visitors cannot insert contact messages directly');
select pg_temp.check((select count(*) = 5 and bool_and(email = 'fan@test.com') from public.contact_messages), 'contact messages are saved, email in lower case');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(not exists (select 1 from public.contact_messages), 'a creator cannot read contact messages');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 5 from public.contact_messages), 'the super admin reads contact messages');
update public.contact_messages set status = 'replied' where message = 'Two';
select pg_temp.check((select status = 'replied' from public.contact_messages where message = 'Two'), 'the super admin marks a message replied');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- admin spotlight
update public.shows set status = 'published', starts_at = now() + interval '5 days' where id = '40000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_spotlight() is null
                     and public.admin_save_placement(null, '40000000-0000-0000-0000-000000000001', now(), null, 1, null, false, null, 'EGP', null, null) = 'forbidden',
  'only the super admin manages the Spotlight');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_save_placement(null, '40000000-0000-0000-0000-000000000001', now() - interval '1 minute', now() + interval '30 days',
                                                 20, 1, true, 1000, 'EGP', 'Promoter', null) = 'ok',
  'the super admin adds a placement');
select pg_temp.check((select sp.ends_at <= s.starts_at from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
                      where sp.client_name = 'Promoter'),
  'a placement ends when the show starts');
select pg_temp.check(public.admin_save_placement(null, '40000000-0000-0000-0000-000000000001', now() + interval '10 days', null, 0, null, false, null, 'EGP', null, null) = 'bad_dates',
  'a placement cannot start after the show');
select pg_temp.check((select (public.admin_spotlight() -> 'stats' ->> 'live')::int >= 1
                             and (public.admin_spotlight() -> 'stats' ->> 'revenue')::numeric = 1000),
  'the Spotlight page counts live placements and revenue');
select pg_temp.check(jsonb_array_length(public.admin_spotlight_shows('show one')) = 1, 'the placement picker finds upcoming shows');
select pg_temp.check(public.admin_spotlight_settings(11, 6) = 'bad_value' and public.admin_spotlight_settings(10, 8) = 'ok'
                     and public.admin_spotlight_settings(4, 8) = 'ok',
  'carousel settings stay within limits (up to 10 slides)');
select pg_temp.check(public.admin_save_setting('spotlight_slides', '11'::jsonb) = 'bad_value'
                     and public.admin_save_setting('spotlight_slides', '7'::jsonb) = 'ok',
  'Settings > Homepage saves the Spotlight count (1 to 10)');
select pg_temp.check((public.admin_spotlight() -> 'settings' ->> 'slides')::int = 7, 'the Spotlight page reads the saved count');
select pg_temp.check(public.admin_set_placement_hidden((select id from public.spotlight_placements where client_name = 'Promoter'), true) = 'ok',
  'the super admin hides a placement');
select pg_temp.check((select count(*) = 0 from public.v_spotlight v join public.spotlight_placements sp on sp.id = v.placement_id where sp.client_name = 'Promoter')
                     and jsonb_array_length(public.admin_spotlight() -> 'live') = (select count(*) from public.v_spotlight)
                     and (select bool_or((e ->> 'is_hidden')::boolean) from jsonb_array_elements(public.admin_spotlight() -> 'placements') e),
  'a hidden placement stays in the admin list but leaves the homepage');
set local role anon;
select pg_temp.check((select count(*) = 0 from public.spotlight_placements where client_name = 'Promoter'),
  'visitors cannot read a hidden placement');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_set_placement_hidden((select id from public.spotlight_placements limit 1), false) = 'forbidden',
  'only the super admin hides or shows placements');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.check(public.admin_set_placement_hidden((select id from public.spotlight_placements where client_name = 'Promoter'), false) = 'ok',
  'the super admin shows a placement again');
select pg_temp.check((select count(*) = 1 from public.v_spotlight v join public.spotlight_placements sp on sp.id = v.placement_id where sp.client_name = 'Promoter'),
  'showing a placement again puts it back on the homepage');
insert into public.spotlight_placements (show_id, starts_at, ends_at, priority, client_name)
values ('40000000-0000-0000-0000-000000000001', now() - interval '1 minute', now() + interval '1 day', 5, 'Second');
select pg_temp.check(public.admin_reorder_placements(array[(select id from public.spotlight_placements where client_name = 'Promoter')]) = 'stale',
  'reordering needs the full live list');
select pg_temp.check(public.admin_reorder_placements(array[(select id from public.spotlight_placements where client_name = 'Second')]
                       || array(select (e ->> 'id')::uuid from jsonb_array_elements(public.admin_spotlight() -> 'live') e
                                where e ->> 'client_name' is distinct from 'Second')) = 'ok',
  'the super admin saves a dragged order');
select pg_temp.check((public.admin_spotlight() -> 'live' -> 0 ->> 'client_name') = 'Second',
  'dragging a card to the front puts it first in the carousel');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_reorder_placements(array[]::uuid[]) = 'forbidden', 'only the super admin reorders the Spotlight');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
delete from public.spotlight_placements where client_name = 'Second';
set local request.jwt.claim.aal = '';
set local role anon;
select public.record_page_stat('spotlight_view', '40000000-0000-0000-0000-000000000001');
select public.record_page_stat('spotlight_click', '40000000-0000-0000-0000-000000000001');
reset role;
select pg_temp.check((select impressions = 1 and clicks = 1 from public.spotlight_placements where client_name = 'Promoter'),
  'visitors add Spotlight views and clicks to the live placement');
select pg_temp.check((select sum(count) = 1 from public.spotlight_clicks where show_id = '40000000-0000-0000-0000-000000000001'),
  'a Spotlight click is also counted for its day');
set local role authenticated;
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_end_placement((select id from public.spotlight_placements where client_name = 'Promoter')) = 'ended',
  'the super admin ends a live placement');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- admin activity log
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_activity('', null, '', '', 'all', null, 50) is null, 'only the super admin reads the whole activity log');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) >= 1 from jsonb_array_elements(public.admin_activity('', null, 'show', '', 'all', null, 50) -> 'rows') r
                      where r ->> 'target' like 'Show One%'),
  'the activity log names the show that changed');
select pg_temp.check((select count(*) >= 1 from jsonb_array_elements(public.admin_activity('', null, 'spotlight', '', 'all', null, 50) -> 'rows') r),
  'Spotlight placements are logged');
select pg_temp.check((select (public.admin_activity('', null, '', '', 'all', null, 1) ->> 'more')::boolean
                             and jsonb_array_length(public.admin_activity('', null, '', '', 'all', null, 1) -> 'rows') = 1),
  'the activity log comes in pages');
select pg_temp.check((select count(*) >= 1 from jsonb_array_elements(public.admin_activity('', null, '', 'update', 'all', null, 50) -> 'rows') r
                      where r -> 'changes' is not null and r -> 'changes' <> 'null'::jsonb),
  'edits keep the changed fields, before and after');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- admin settings
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_settings() is null and public.admin_save_setting('track_count', '8') = 'forbidden',
  'only the super admin reads and changes settings');
select pg_temp.check(public.admin_add_venue('10000000-0000-0000-0000-000000000001', 'X venue', null, 'https://maps.app.goo.gl/x', null, null, null) = 'forbidden'
                     and public.admin_update_venue('10000000-0000-0000-0000-000000000001', 'X', null, null, 'https://maps.app.goo.gl/x', null, null, null) = 'forbidden',
  'only the super admin adds venues here');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_save_setting('track_count', '8') = 'ok', 'the super admin changes a homepage setting');
select pg_temp.check((select value = '8'::jsonb from public.site_settings where key = 'track_count'), 'a saved setting is stored');
select pg_temp.check(public.admin_save_setting('track_count', '99') = 'bad_value'
                     and public.admin_save_setting('is_super_admin', 'true') = 'bad_value'
                     and public.admin_save_setting('default_city', '"atlantis"') = 'bad_value',
  'settings stay within their limits and known keys');
select pg_temp.check(public.admin_save_setting('tours_count', '4') = 'ok'
                     and public.admin_save_setting('tours_count', '1') = 'bad_value'
                     and public.admin_save_setting('tours_count', '13') = 'bad_value',
  'the homepage tours count stays between 2 and 12');
select pg_temp.check(public.admin_save_setting('venues_count', '6') = 'ok'
                     and public.admin_save_setting('venues_count', '2') = 'bad_value'
                     and public.admin_save_setting('venues_count', '13') = 'bad_value',
  'the homepage venues count stays between 3 and 12');
select pg_temp.check(public.admin_add_city('10000000-0000-0000-0000-000000000001', '  New   Giza ') = 'ok', 'the super admin adds a city');
select pg_temp.check(public.admin_add_city('10000000-0000-0000-0000-000000000001', 'new giza') = 'exists', 'a city is added only once');
select pg_temp.check((select slug = 'new-giza' and name = 'New Giza' from public.cities where name = 'New Giza'), 'a new city gets a clean name and address');
select pg_temp.check(jsonb_array_length(public.admin_settings() -> 'super_admins') >= 1, 'the settings list the super admins');
select pg_temp.check(public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'The Room', 'https://theroom.example', 'https://maps.app.goo.gl/abc123', null, null, null) = 'ok',
  'the super admin adds a venue');
select pg_temp.check(public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'the room', null, 'https://maps.app.goo.gl/abc123', null, null, null) = 'exists'
                     and public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'Other', null, 'https://evil.example/maps', null, null, null) = 'bad_value'
                     and public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'Other', 'javascript:alert(1)', 'https://www.google.com/maps/place/x', null, null, null) = 'bad_value',
  'a venue needs a new name, a Google Maps link and a web address');
select pg_temp.check((select status = 'published' and slug = 'the-room-new-giza' and website = 'https://theroom.example' from public.venues where name = 'The Room'),
  'a venue added by the super admin is published');
select pg_temp.check(public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'Club Two', null, 'https://maps.app.goo.gl/z', '@club.two', 'facebook.com/clubtwo/', null) = 'ok',
  'a venue can have Instagram and Facebook');
select pg_temp.check((select instagram_url = 'https://www.instagram.com/club.two' and facebook_url = 'https://www.facebook.com/clubtwo' from public.venues where name = 'Club Two'),
  'Instagram and Facebook are saved as clean links');
select pg_temp.check(public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'Club Three', null, 'https://maps.app.goo.gl/z', 'https://evil.example/x', null, null) = 'bad_value'
                     and public.admin_add_venue((select id from public.cities where name = 'New Giza'), 'Club Three', null, 'https://maps.app.goo.gl/z', null, 'javascript:alert(1)', null) = 'bad_value',
  'Instagram and Facebook must be real links or names');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'The Room'), 'Lycée Room & Bar', null, null, 'https://maps.app.goo.gl/abc123', null, null, null) = 'ok', 'the super admin renames a venue');
select pg_temp.check((select slug = 'lycee-room-and-bar-new-giza' from public.venues where name = 'Lycée Room & Bar'),
  'a renamed venue gets an address that matches its new name');
select pg_temp.check((select v.name = 'Lycée Room & Bar' from public.venue_old_slugs o join public.venues v on v.id = o.venue_id where o.slug = 'the-room-new-giza'),
  'the old venue address is kept and points to the venue');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Lycée Room & Bar'), 'Lycée Room & Bar', 'New address', null, 'https://maps.app.goo.gl/abc123', null, null, null) = 'ok', 'the super admin edits a renamed venue');
select pg_temp.check((select count(*) = 1 from public.venue_old_slugs where venue_id = (select id from public.venues where name = 'Lycée Room & Bar')),
  'saving a venue without renaming it keeps its address');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Lycée Room & Bar'), 'The Room', null, null, 'https://maps.app.goo.gl/abc123', null, null, null) = 'ok', 'the super admin renames a venue back');
select pg_temp.check((select slug = 'the-room-new-giza' from public.venues where name = 'The Room')
                     and not exists (select 1 from public.venue_old_slugs where slug = 'the-room-new-giza')
                     and exists (select 1 from public.venue_old_slugs where slug = 'lycee-room-and-bar-new-giza'),
  'renaming a venue back gives it its first address again');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Club Two'), 'Club 2', '5 Main St', 'https://club2.example', 'https://www.google.com/maps/place/club', 'https://instagram.com/club2', '', null) = 'ok',
  'the super admin edits a venue');
select pg_temp.check((select name = 'Club 2' and address = '5 Main St' and instagram_url = 'https://www.instagram.com/club2' and facebook_url is null from public.venues where slug = 'club-2-new-giza')
                     and exists (select 1 from public.venue_old_slugs where slug = 'club-two-new-giza'),
  'venue edits are saved and the web address follows the new name');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Club 2'), 'The Room', null, null, 'https://maps.app.goo.gl/z', null, null, null) = 'exists',
  'a venue cannot take the name of another venue in its city');
-- Venue area and logo
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Club 2'), 'Club 2', '5 Main St', null, 'https://maps.app.goo.gl/z', null, null, '  Sheikh   Zayed ') = 'ok',
  'the super admin sets a venue area');
select pg_temp.check((select area = 'Sheikh Zayed' from public.venues where name = 'Club 2'), 'a venue area is saved clean');
select pg_temp.check(public.admin_update_venue((select id from public.venues where name = 'Club 2'), 'Club 2', null, null, 'https://maps.app.goo.gl/z', null, null, repeat('a', 61)) = 'bad_value',
  'an area is at most 60 characters');
select pg_temp.check(public.admin_set_venue_logo((select id from public.venues where name = 'Club 2'),
                       'https://x.supabase.co/storage/v1/object/public/venues/' || (select id from public.venues where name = 'Club 2') || '/logo-1.webp') = 'ok',
  'the super admin sets a venue logo');
select pg_temp.check((select logo_url like '%/logo-1.webp' from public.venues where name = 'Club 2'), 'a venue logo is saved');
select pg_temp.check(public.admin_set_venue_logo((select id from public.venues where name = 'Club 2'), 'https://evil.example/logo.png') = 'bad_value'
                     and public.admin_set_venue_logo((select id from public.venues where name = 'Club 2'),
                       'https://x.supabase.co/storage/v1/object/public/venues/' || (select id from public.venues where name = 'The Room') || '/logo-1.webp') = 'bad_value'
                     and public.admin_set_venue_logo(gen_random_uuid(), null) = 'not_found',
  'a logo must be a file of that venue in the venues bucket');
select pg_temp.check(public.admin_set_venue_logo((select id from public.venues where name = 'Club 2'), null) = 'ok',
  'the super admin removes a venue logo');
select pg_temp.check((select logo_url is null from public.venues where name = 'Club 2'), 'a removed logo is gone');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  insert into public.venues (city_id, name, slug, status, created_by)
  values ((select id from public.cities where name = 'New Giza'), 'Sneaky Venue', 'sneaky-venue', 'pending', '00000000-0000-0000-0000-00000000000b');
  raise exception 'FAILED: a creator suggested a venue';
exception when insufficient_privilege then
  raise notice 'ok - only the super admin adds venues (no suggestions)';
end $$;
select pg_temp.check(public.admin_set_venue_logo((select id from public.venues where name = 'Club 2'), null) = 'forbidden',
  'only the super admin changes a venue logo');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
-- Bulk import (Admin > Bulk import)
select pg_temp.check((public.admin_import_comedians('[{"name":"Import One","name_ar":"واحد","slug_base":"import-one","home_country_id":"10000000-0000-0000-0000-000000000001","instagram_url":"https://instagram.com/importone"},{"name":"import one","slug_base":"import-one"}]'::jsonb)
                      = '{"comedians": 1, "skipped": 1}'::jsonb),
  'the super admin imports comedians; a name already there is skipped');
select pg_temp.check((select status = 'published' and seeded and slug = 'import-one' and name_ar = 'واحد' from public.comedians where name = 'Import One'),
  'imported comedians are published and seeded');
select pg_temp.check(not exists (select 1 from public.profile_access pa join public.comedians c on c.id = pa.comedian_id where c.name = 'Import One'),
  'the super admin does not become admin of imported comedians');
select pg_temp.check((public.admin_import_shows(jsonb_build_array(
    jsonb_build_object('title', 'Import Night', 'slug_base', 'import-night-2030-01-10', 'starts_at', '2030-01-10T18:30:00Z',
      'city_id', '20000000-0000-0000-0000-000000000001', 'new_venue', jsonb_build_object('name', 'Import Hall', 'address', 'Downtown'),
      'zone', 'local', 'market_country_id', '10000000-0000-0000-0000-000000000001', 'currency', 'EGP', 'signal', 'strong',
      'good_to_know', jsonb_build_array('No photos'), 'source_url', 'https://www.instagram.com/p/abc',
      'performers', jsonb_build_array(jsonb_build_object('kind', 'comedian', 'id', (select id from public.comedians where name = 'Import One')),
                                      jsonb_build_object('kind', 'new', 'name', 'Brand New Comic'))),
    jsonb_build_object('title', 'Import Night', 'slug_base', 'import-night-2030-01-10', 'starts_at', '2030-01-10T20:30:00Z',
      'city_id', '20000000-0000-0000-0000-000000000001', 'new_venue', jsonb_build_object('name', 'import hall'),
      'zone', 'local', 'market_country_id', '10000000-0000-0000-0000-000000000001',
      'performers', jsonb_build_array(jsonb_build_object('kind', 'new', 'name', 'brand new comic')))))
   = '{"shows": 2, "venues": 1, "comedians": 1}'::jsonb),
  'the super admin imports shows; a new venue and a new performer are added once');
select pg_temp.check((select bool_and(s.status = 'pending' and s.source_type = 'aggregated') and count(*) = 2
                             and bool_or(s.slug = 'import-night-2030-01-10-2') and bool_or(s.signal = 'strong' and s.source_url = 'https://www.instagram.com/p/abc')
                      from public.shows s where s.title = 'Import Night'),
  'imported shows wait as pending, keep their source and get free addresses');
select pg_temp.check((select status = 'pending' from public.venues where name = 'Import Hall')
                     and (select status = 'pending' and seeded from public.comedians where name = 'Brand New Comic')
                     and not exists (select 1 from public.profile_access pa join public.comedians c on c.id = pa.comedian_id where c.name = 'Brand New Comic'),
  'new venues and performers from a show import wait as pending, with no admin');
select pg_temp.check((select array_agg(coalesce(c.name, '') order by sp.billing_order) = array['Import One', 'Brand New Comic']
                      from public.show_performers sp join public.shows s on s.id = sp.show_id left join public.comedians c on c.id = sp.comedian_id
                      where s.slug = 'import-night-2030-01-10'),
  'imported performers keep their order');
-- Admin > Profiles > Edit: the super admin changes any profile directly, even a verified one's name.
update public.comedians set verified = true where name = 'Import One';
update public.comedians set name = 'Import Uno', bio = 'Edited by the super admin' where name = 'Import One';
select pg_temp.check((select bio = 'Edited by the super admin' from public.comedians where name = 'Import Uno')
                     and not exists (select 1 from public.profile_name_changes pc join public.comedians c on c.id = pc.comedian_id where c.name = 'Import Uno'),
  'the super admin edits a verified profile and the new name saves at once');
-- Delete a profile for good: solo shows go with it, shared shows stay without it.
select pg_temp.check((select public.admin_profile_delete_impact('comedian', id) = '{"name": "Brand New Comic", "solo_shows": 1, "shared_shows": 1, "tours": 0, "solo_podcasts": 0}'::jsonb
                      from public.comedians where name = 'Brand New Comic'),
  'the delete step says which shows go and which stay');
select pg_temp.check((select public.admin_delete_profile('comedian', id) = 'ok' from public.comedians where name = 'Brand New Comic'),
  'the super admin deletes a comedian');
select pg_temp.check(not exists (select 1 from public.comedians where name = 'Brand New Comic')
                     and (select count(*) = 1 from public.shows where title = 'Import Night')
                     and (select count(*) = 1 from public.show_performers sp join public.shows s on s.id = sp.show_id where s.title = 'Import Night'),
  'the super admin deletes a comedian: their solo show goes, the shared show stays');
select pg_temp.check(public.admin_delete_profile('comedian', gen_random_uuid()) = 'not_found'
                     and public.admin_delete_profile('venue', gen_random_uuid()) = 'forbidden',
  'deleting needs a real comedian or group');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(public.admin_import_comedians('[{"name":"Sneaky"}]'::jsonb) is null and public.admin_import_shows('[]'::jsonb) is null,
  'only the super admin can bulk import');
select pg_temp.check(public.admin_delete_profile('comedian', (select id from public.comedians where name = 'Import Uno')) = 'forbidden'
                     and public.admin_profile_delete_impact('comedian', (select id from public.comedians where name = 'Import Uno')) is null,
  'only the super admin can delete a profile');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = '';
reset role;


-- Ticket clicks per ticket site (ticket referrals).
insert into public.shows (id, slug, title, starts_at, city_id, zone, market_country_id, status, signal, ticket_url)
values ('40000000-0000-0000-0000-00000000b0b1', 'ticket-site-test', 'Ticket Site Test', now() + interval '2 days',
        '20000000-0000-0000-0000-000000000001', 'local', '10000000-0000-0000-0000-000000000001', 'published', 'strong',
        'https://WWW.TicketsMarche.com/event/9?x=1');
update public.shows set status = 'published', ticket_url = 'https://www.ticketsmarche.com/event/9?x=1'
where id = '40000000-0000-0000-0000-00000000b0b1';
set local role anon;
select public.record_page_stat('ticket_click', '40000000-0000-0000-0000-00000000b0b1');
select public.record_page_stat('ticket_click', '40000000-0000-0000-0000-00000000b0b1');
do $$ begin
  perform 1 from public.ticket_clicks;
  raise exception 'FAILED: anon read ticket clicks';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read ticket clicks';
end $$;
reset role;
select pg_temp.check((select count(*) = 1 and sum(count) = 2 and min(site) = 'ticketsmarche.com' from public.ticket_clicks
                      where show_id = '40000000-0000-0000-0000-00000000b0b1'),
  'a ticket click is counted for the ticket site of the show''s own link');
select pg_temp.check(private.ticket_site('http://user@tix.example.com:8080/a') = 'tix.example.com'
                     and private.ticket_site('not a link') is null,
  'ticket_site reads the domain from a link');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select (e ->> 'clicks')::int = 2 and (e ->> 'shows')::int = 1
                      from jsonb_array_elements(public.admin_ticket_sites()) e where e ->> 'site' = 'ticketsmarche.com'),
  'the super admin sees ticket clicks per site');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
set local request.jwt.claim.aal = '';
select pg_temp.check(public.admin_ticket_sites() is null, 'only the super admin sees ticket clicks per site');
select pg_temp.check(public.admin_ticket_sites_range(current_date - 30, current_date) is null
                     and public.admin_overview_numbers(current_date - 30, current_date) is null
                     and public.admin_overview_listings() is null
                     and public.admin_attention() is null,
  'only the super admin sees the Overview numbers, Needs attention and ticket sites by date');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select (r ->> 'total')::int = 2 and (r ->> 'unrecorded')::int = 0
                             and r -> 'sites' -> 0 ->> 'site' = 'ticketsmarche.com' and (r -> 'sites' -> 0 ->> 'clicks')::int = 2
                      from (select public.admin_ticket_sites_range(current_date - 30, current_date + 1) as r) x),
  'ticket clicks by site for any dates add up to the total');
select pg_temp.check(private.ticket_brand('riyadh.platinumlist.net') = 'platinumlist.net'
                     and private.ticket_brand('platinumlist.net') = 'platinumlist.net'
                     and private.ticket_brand('tazkarti.com') = 'tazkarti.com',
  'Platinumlist city sites count as one site');
select pg_temp.check((select (n ->> 'clicks')::int = 2 and (n -> 'accounts' ->> 'total')::int >= 1
                             and (n ->> 'spotlight_clicks')::int = 1 and (n ->> 'upcoming_shows')::int >= 1
                      from (select public.admin_overview_numbers(current_date - 30, current_date + 1) as n) x),
  'the super admin sees the Overview numbers for the chosen dates');
select pg_temp.check(public.admin_overview_numbers(current_date, current_date - 1) is null,
  'reversed dates give no Overview numbers');
select pg_temp.check((select (n ->> 'shows')::int >= 1 and (n ->> 'comedians') = (n ->> 'comedians_total')
                             and (n ->> 'venues') = (n ->> 'venues_total')
                      from (select public.admin_overview_listings() as n) x),
  'the Overview listings without dates count the whole site');
select pg_temp.check((select (n ->> 'shows')::int = 0 and (n ->> 'tours')::int = 0 and (n ->> 'comedians')::int = 0
                             and (n ->> 'venues')::int = 0 and (n ->> 'comedians_total')::int >= 1
                      from (select public.admin_overview_listings('2001-01-01', '2001-01-31') as n) x),
  'the Overview listings follow the chosen dates');
select pg_temp.check((select (n ->> 'comedians') = (n ->> 'comedians_total') and (n ->> 'groups') = (n ->> 'groups_total')
                             and (n ->> 'venues') = (n ->> 'venues_total') and (n ->> 'venues_total')::int >= 1
                      from (select public.admin_overview_listings(current_date - 1, current_date + 1) as n) x),
  'comedians, groups and venues added in the chosen dates are counted');
select pg_temp.check(public.admin_overview_listings(current_date, current_date - 1) is null
                     and public.admin_overview_listings(current_date, null) is null,
  'reversed or half-filled dates give no Overview listings');
select pg_temp.check((select jsonb_typeof(a -> 'queue') = 'array' and (a -> 'no_poster' ->> 'count') is not null
                             and (a -> 'errors' ->> 'count') is not null
                      from (select public.admin_attention() as a) x),
  'the super admin sees Needs attention');
reset role;

-- Error log (Activity log, Errors tab).
set local request.jwt.claim.sub = '';
set local request.jwt.claim.aal = '';
set local role anon;
select public.log_site_error('{"source":"render","message":"Boom","digest":"2434855665","path":"/shows"}'::jsonb);
select public.log_site_error('{"source":"render","message":"Boom","digest":"2434855665","path":"/shows"}'::jsonb);
select public.log_site_error('{"source":"hack","message":"x"}'::jsonb);
do $$ begin
  perform 1 from public.site_errors;
  raise exception 'FAILED: anon read the error log';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read the error log';
end $$;
reset role;
select pg_temp.check((select count(*) = 1 and sum(times) = 2 and min(account_id::text) is null from public.site_errors),
  'a visitor''s error is logged once and counted twice; unknown sources are ignored');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
set local request.jwt.claim.aal = '';
select public.log_site_error('{"source":"browser","message":"Hydration failed","path":"/comedians"}'::jsonb);
select pg_temp.check(public.admin_site_errors('', '', 'all', 100) is null, 'only the super admin reads the error log');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select jsonb_array_length(r -> 'rows') = 2 and (r ->> 'last24')::int = 2 from (select public.admin_site_errors('', '', '7d', 100) r) x),
  'the super admin sees the error log');
select pg_temp.check((select (r -> 'rows' -> 0 ->> 'path') = '/shows' and (r -> 'rows' -> 0 ->> 'times')::int = 2
                      from (select public.admin_site_errors('2434855665', 'server', 'all', 100) r) x),
  'the super admin finds an error by its reference');
select pg_temp.check((select (r -> 'rows' -> 0 ->> 'who') is not null and jsonb_array_length(r -> 'rows') = 1
                      from (select public.admin_site_errors('', 'browser', 'today', 100) r) x),
  'a signed-in person''s browser error shows who it was');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- social images
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_log_social_image((select id from public.comedians limit 1), 'comedian_feature', null) = 'forbidden',
  'only the super admin logs a social image');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_log_social_image((select id from public.comedians limit 1), 'comedian_feature', 'Hamo') = 'ok',
  'the super admin logs a social image download');
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_activity('', null, 'comedian', 'generate_social_image', 'all', null, 50) -> 'rows') r),
  'social image downloads show in the activity log');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- venue on homepage flag
select pg_temp.check((select bool_and(on_homepage) from public.venues), 'every venue starts on the homepage');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.admin_set_venue_homepage((select id from public.venues limit 1), false) = 0,
  'only the super admin can use the venue homepage switch');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check(public.admin_set_venue_homepage((select id from public.venues order by id limit 1), false) = 1,
  'the super admin takes a venue off the homepage');
select pg_temp.check((select not on_homepage from public.venues order by id limit 1),
  'the venue is off the homepage');
select pg_temp.check((select bool_or((e ->> 'on_homepage')::boolean = false) from jsonb_array_elements(public.admin_venues('', '')) e),
  'the admin Venues list shows the homepage flag');
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- free entrance flag
select pg_temp.check((select bool_and(not free_entry) from public.shows), 'shows start without Free Entry');
select pg_temp.check(exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'v_upcoming_shows' and column_name = 'free_entry'),
  'the public show list carries Free Entry');
select pg_temp.check(exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'v_spotlight' and column_name = 'free_entry'),
  'Spotlight carries Free Entry');

-- ---------------------------------------------------------------- past shows (v_public_shows)
insert into public.shows (id, slug, title, starts_at, city_id, zone, market_country_id, status)
values ('40000000-0000-0000-0000-0000000000a7', 'past-night', 'Past Night', now() - interval '3 days',
        '20000000-0000-0000-0000-000000000001', 'local', '10000000-0000-0000-0000-000000000001', 'published'),
       ('40000000-0000-0000-0000-0000000000a8', 'past-draft', 'Past Draft', now() - interval '3 days',
        '20000000-0000-0000-0000-000000000001', 'local', '10000000-0000-0000-0000-000000000001', 'draft');
set local role anon;
select pg_temp.check((select count(*) = 1 from public.v_public_shows where slug = 'past-night'),
  'visitors see a past published show in the public show list');
select pg_temp.check(not exists (select 1 from public.v_public_shows where slug = 'past-draft'),
  'visitors never see a past draft');
select pg_temp.check(not exists (select 1 from public.v_upcoming_shows where slug = 'past-night'),
  'the upcoming list still leaves past shows out');
select pg_temp.check((select count(*) from public.v_public_shows where starts_at >= now())
                     = (select count(*) from public.v_upcoming_shows),
  'the public list holds every upcoming show too');
reset role;
select pg_temp.check((select array_agg(column_name::text order by ordinal_position) from information_schema.columns
                      where table_schema = 'public' and table_name = 'v_public_shows')
                     = (select array_agg(column_name::text order by ordinal_position) from information_schema.columns
                      where table_schema = 'public' and table_name = 'v_upcoming_shows'),
  'past and upcoming lists have the same columns');
delete from public.shows where id in ('40000000-0000-0000-0000-0000000000a7', '40000000-0000-0000-0000-0000000000a8');

-- ---------------------------------------------------------------- old venue addresses
set local role anon;
select pg_temp.check((select count(*) >= 1 from public.venue_old_slugs), 'visitors can look up an old venue address');
select pg_temp.check(not has_table_privilege('anon', 'public.venue_old_slugs', 'insert')
                     and not has_table_privilege('authenticated', 'public.venue_old_slugs', 'delete'),
  'nobody changes old venue addresses directly');
reset role;

-- ---------------------------------------------------------------- visitor insights (part 1)
update public.comedy_groups set status = 'published' where slug = 'style-test';
set local role anon;
select public.record_visit('group_view', (select id from public.comedy_groups where slug = 'style-test'),
  '203.0.113.7', 'Mozilla/5.0 test', 'eg', 'Cairo', 'instagram', 'phone');
select public.record_visit('group_view', (select id from public.comedy_groups where slug = 'style-test'),
  '203.0.113.7', 'Mozilla/5.0 test', 'EG', 'Cairo', 'nonsense', 'fridge');
select public.record_visit('group_view', (select id from public.comedy_groups where slug = 'style-test'),
  '198.51.100.9', 'Mozilla/5.0 test', null, null, 'google', 'computer');
select public.record_visit('comedian_view', '30000000-0000-0000-0000-0000000000ff', '1.1.1.1', 'x', 'EG', null, 'direct', 'phone');
do $$ begin
  perform 1 from public.visits;
  raise exception 'FAILED: anon read visits';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read visits';
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  perform 1 from public.visits;
  raise exception 'FAILED: a creator read visits';
exception when insufficient_privilege then
  raise notice 'ok - signed-in accounts cannot read visits directly';
end $$;
reset role;
select pg_temp.check((select count(*) = 3 from public.visits), 'visits are saved only for public pages');
select pg_temp.check((select count(distinct visitor) = 2 and bool_and(visitor ~ '^[0-9a-f]{16}$') from public.visits),
  'the same IP and browser on the same day get the same visitor code');
select pg_temp.check(not exists (select 1 from public.visits where visitor like '%203%' or city like '%203%'),
  'no IP address is stored');

select pg_temp.check((select count(*) = 1 from public.visits where source = 'direct' and device = 'computer' and country = 'EG'),
  'unknown source and device fall back to direct and computer');
select pg_temp.check((select count(*) = 1 from private.visit_salts), 'only one daily salt is kept');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(public.admin_insights_daily(current_date - 7, current_date) is null,
  'a creator cannot read the admin insights');
select pg_temp.check(public.admin_insights_breakdown(current_date - 7, current_date) is null,
  'a creator cannot read where visitors come from');
select pg_temp.check(public.admin_insights_top(current_date - 7, current_date) is null,
  'a creator cannot read the top lists');
select pg_temp.check(public.admin_insights_entity('group', 'style-test', current_date - 6, current_date, current_date - 13, current_date - 7) is null,
  'a creator cannot read one page''s insights');
select pg_temp.check(not has_function_privilege('authenticated', 'private.insights_daily(uuid[], date, date)', 'execute'),
  'the insights helpers are private');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select (e->>'people')::int = 2 and (e->>'views')::int >= 2
                      from jsonb_array_elements(public.admin_insights_daily((now() at time zone 'Africa/Cairo')::date - 7, (now() at time zone 'Africa/Cairo')::date + 1)) e
                      where (e->>'day')::date = (now() at time zone 'Africa/Cairo')::date),
  'the super admin sees daily views and unique people');
select pg_temp.check((select (b->>'views')::int = 3
                             and b->'sources'->0->>'key' in ('instagram', 'direct', 'google')
                             and jsonb_array_length(b->'devices') = 2
                             and jsonb_array_length(b->'cities') = 0
                      from (select public.admin_insights_breakdown(current_date - 7, current_date + 1) as b) x),
  'the super admin sees sources, devices and countries; small cities stay hidden');
select pg_temp.check((select b->'groups'->0->>'slug' = 'style-test' and (b->'groups'->0->>'views')::int >= 2
                             and (b->'groups'->0->>'people')::int = 2 and jsonb_typeof(b->'shows') = 'array'
                      from (select public.admin_insights_top(current_date - 7, current_date + 1) as b) x),
  'the super admin sees the most viewed pages with their unique people');
select pg_temp.check((select e->>'name' is not null and (e->'daily'->-1->>'people')::int = 2
                             and (e->'breakdown'->>'views')::int = 3 and jsonb_typeof(e->'shows') = 'array'
                      from (select public.admin_insights_entity('group', 'style-test',
                              (now() at time zone 'Africa/Cairo')::date - 6, (now() at time zone 'Africa/Cairo')::date,
                              (now() at time zone 'Africa/Cairo')::date - 13, (now() at time zone 'Africa/Cairo')::date - 7) as e) x),
  'the super admin sees one group''s own numbers');
select pg_temp.check(public.admin_insights_entity('group', 'no-such-group', current_date - 6, current_date, current_date - 13, current_date - 7) is null,
  'an unknown page gives nothing');
set local request.jwt.claim.aal = '';
reset role;

-- robot bursts: 5+ different computers from one city, same source, within 10 seconds
create temp table burst_out (n int, r text);
grant all on burst_out to anon;
set local role anon;
insert into burst_out select g, public.record_visit('group_view', (select id from public.comedy_groups where slug = 'style-test'),
  '192.0.2.' || g, 'Mozilla/5.0 robot', 'US', 'Ashburn', 'google', 'computer') from generate_series(1, 6) g;
insert into burst_out select 100 + g, public.record_visit('group_view', (select id from public.comedy_groups where slug = 'style-test'),
  '192.0.3.' || g, 'Mozilla/5.0 phone', 'EG', 'Giza', 'instagram', 'phone') from generate_series(1, 6) g;
reset role;
select pg_temp.check((select count(*) = 0 from public.visits where city = 'Ashburn'), 'a robot burst of computers is removed');
select pg_temp.check((select array_agg(r order by n) = '{ok,ok,ok,ok,burst,burst}' from burst_out where n < 100),
  'the 5th view of a burst and later ones are reported as burst');
select pg_temp.check((select count(*) = 6 from public.visits where city = 'Giza'), 'many phones at once still count');
delete from public.visits where city = 'Giza';

-- ---------------------------------------------------------------- Instagram followers
insert into public.instagram_daily (day, followers, posts) values
  (current_date - 2, 100, 10), (current_date - 1, 104, 11), (current_date - 10, 90, 9);
insert into public.instagram_status (ok, message, username, token_tag, token_since)
  values (false, 'test', 'comedy_radar', 'abcdef012345', current_date);
set local role anon;
do $$ begin
  perform 1 from public.instagram_daily;
  raise exception 'FAILED: anon read instagram_daily';
exception when insufficient_privilege then
  raise notice 'ok - anon cannot read instagram followers';
end $$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  insert into public.instagram_daily (day, followers) values (current_date, 5);
  raise exception 'FAILED: a creator wrote instagram_daily';
exception when insufficient_privilege then
  raise notice 'ok - signed-in accounts cannot write instagram followers';
end $$;
select pg_temp.check(public.admin_instagram(current_date - 7, current_date) is null,
  'a creator cannot read the Instagram followers');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select jsonb_array_length(i->'days') = 2 and (i->>'before')::int = 90
                             and (i->'days'->-1->>'followers')::int = 104 and i->'status'->>'username' = 'comedy_radar'
                             and not (i->'status' ? 'token_tag')
                      from (select public.admin_instagram(current_date - 7, current_date) as i) x),
  'the super admin sees followers per day, the count before and the status (no token fingerprint)');
select pg_temp.check((select (h->>'db_bytes')::bigint > 0 and (h->>'file_bytes')::bigint >= 0 and h ? 'instagram_auto_at' and h ? 'google'
                      from (select public.admin_site_health() as h) x),
  'the super admin sees the site health facts');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(public.admin_site_health() is null, 'a creator cannot read the site health facts');
do $$ begin
  perform 1 from public.google_status;
  raise exception 'FAILED: a creator read google_status';
exception when insufficient_privilege then
  raise notice 'ok - signed-in accounts cannot read the google check directly';
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = '';
reset role;

-- ---------------------------------------------------------------- member type and deleting accounts
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000d', 'd@test', '{"full_name":"Fan D"}');
select pg_temp.check(private.account_role('00000000-0000-0000-0000-00000000000d') = 'member'
                     and not exists (select 1 from information_schema.columns where table_name = 'accounts' and column_name = 'account_type'),
  'a new sign-up is a member and accounts have no type column');
insert into public.contact_messages (name, email, message) values ('Fan D', 'D@test', 'hello');
insert into public.newsletter_subscribers (email) values ('d@test');
insert into public.activity_log (account_id, action, entity_type, details)
  values (null, 'invite', 'team', '{"name": "d@test"}');
select pg_temp.check((select count(*) from public.comedians) > 0, 'there are comedian pages before deleting');
create temp table cr_before as select count(*) as n from public.comedians;
grant select on cr_before to authenticated;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check(public.admin_delete_account('00000000-0000-0000-0000-00000000000d', 'd@test') = 'forbidden',
  'a creator cannot delete someone else''s account');
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_accounts('d@test', 'member', '') -> 'rows') r
                      where r ->> 'id' = '00000000-0000-0000-0000-00000000000d'),
  'the super admin lists members (no pages)');
select pg_temp.check(public.admin_delete_account('00000000-0000-0000-0000-00000000000c', 's@test') = 'protected',
  'the super admin cannot delete a super admin account');
select pg_temp.check(public.delete_my_account('s@test') = 'protected', 'the super admin cannot delete themselves');
select pg_temp.check(public.admin_delete_account('00000000-0000-0000-0000-00000000000d', 'x@test') = 'mismatch',
  'deleting needs the right email');
select pg_temp.check(public.admin_delete_account('00000000-0000-0000-0000-00000000000d', ' D@Test ') = 'ok',
  'the super admin deletes an account');
set local request.jwt.claim.aal = '';
reset role;
select pg_temp.check(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000d')
                     and not exists (select 1 from public.accounts where id = '00000000-0000-0000-0000-00000000000d'),
  'the deleted person is gone from sign-in and accounts');
select pg_temp.check(not exists (select 1 from public.contact_messages where lower(email) = 'd@test')
                     and not exists (select 1 from public.newsletter_subscribers where email = 'd@test'),
  'their contact messages and newsletter sign-up are gone');
select pg_temp.check(not exists (select 1 from public.activity_log where details::text ilike '%d@test%')
                     and exists (select 1 from public.activity_log where entity_type = 'account' and action = 'delete'),
  'the activity log keeps no trace of their email and records the deletion');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check(public.delete_my_account('a@test') = 'mismatch', 'deleting my account needs my own email');
select pg_temp.check(public.delete_my_account('b@test') = 'ok', 'a person deletes their own account');
reset role;
select pg_temp.check(not exists (select 1 from public.accounts where id = '00000000-0000-0000-0000-00000000000b')
                     and not exists (select 1 from public.profile_access where account_id = '00000000-0000-0000-0000-00000000000b'),
  'their account and page access are gone');
select pg_temp.check((select count(*) from public.comedians) = (select n from cr_before),
  'public comedian pages stay after deleting accounts');

-- Profile photo (8 Dec 2026): only a link into your own avatars folder, and uploads only there.
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.accounts
   set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-00000000000a/photo-1.jpg'
 where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select avatar_url from public.accounts where id = '00000000-0000-0000-0000-00000000000a') like '%/avatars/%photo-1.jpg',
  'a person saves a photo from their own avatars folder');
do $$ begin
  update public.accounts set avatar_url = 'https://evil.example/pixel.gif' where id = '00000000-0000-0000-0000-00000000000a';
  raise exception 'outside photo link was accepted';
exception when sqlstate '22023' then null; end $$;
do $$ begin
  update public.accounts
     set avatar_url = 'https://x.supabase.co/storage/v1/object/public/avatars/00000000-0000-0000-0000-00000000000c/p.jpg'
   where id = '00000000-0000-0000-0000-00000000000a';
  raise exception 'someone else''s photo link was accepted';
exception when sqlstate '22023' then null; end $$;
select pg_temp.check(private.can_write_object('avatars', '00000000-0000-0000-0000-00000000000a/photo-2.jpg'),
  'a person can upload into their own avatars folder');
select pg_temp.check(not private.can_write_object('avatars', '00000000-0000-0000-0000-00000000000c/photo-2.jpg'),
  'a person cannot upload into someone else''s avatars folder');
reset role;

-- Venue Managers (8 Dec 2026): claim a venue, Dina approves, the Manager edits all but name and city.
reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@test', '{"full_name":"Venue Person"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@test', '{"full_name":"Someone Else"}');
insert into public.venues (id, city_id, name, slug, status, map_url) values
  ('50000000-0000-0000-0000-0000000000e1', '20000000-0000-0000-0000-000000000001', 'Laugh Hall', 'laugh-hall-cairo', 'published', 'https://maps.app.goo.gl/hall'),
  ('50000000-0000-0000-0000-0000000000e2', '20000000-0000-0000-0000-000000000001', 'Other Hall', 'other-hall-cairo', 'published', 'https://maps.app.goo.gl/other');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.check(exists (select 1 from public.find_profiles('Laugh Hall') where kind = 'venue' and place = 'Cairo' and slug = 'laugh-hall-cairo'),
  'the claim search finds venues with their city');
insert into public.access_requests (id, type, account_id, venue_id, role, relation, proof_method, proof_value)
values ('90000000-0000-0000-0000-0000000000e1', 'claim', '00000000-0000-0000-0000-0000000000e1',
        '50000000-0000-0000-0000-0000000000e1', 'manager', 'owner', 'official_dm', 'laughhall');
select pg_temp.check(exists (select 1 from public.access_requests where id = '90000000-0000-0000-0000-0000000000e1'),
  'a person claims a venue');
do $$ begin
  insert into public.access_requests (type, account_id, venue_id, role, relation, proof_method, proof_value)
  values ('claim', '00000000-0000-0000-0000-0000000000e1', '50000000-0000-0000-0000-0000000000e2', 'manager', 'owner', 'comedian_confirms', 'X');
  raise exception 'FAILED: venue claim with "the comedian confirms"';
exception when check_violation then raise notice 'ok - a venue claim cannot use "the comedian confirms"';
end $$;
select pg_temp.check(public.manager_update_venue('50000000-0000-0000-0000-0000000000e1', 'Addr', null, 'https://maps.app.goo.gl/hall', null, null, null) = 'forbidden',
  'a venue claim gives no editing before it is approved');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_review_queue() -> 'pending') i
                      where i ->> 'id' = '90000000-0000-0000-0000-0000000000e1'
                        and i -> 'detail' -> 'profile' ->> 'kind' = 'venue' and i ->> 'title' = 'Laugh Hall'),
  'the review queue shows the venue claim');
select pg_temp.check(public.admin_decide_claim('90000000-0000-0000-0000-0000000000e1', 'moderator', false, null, null) = 'not_found',
  'venues get Managers only');
select pg_temp.check(public.admin_decide_claim('90000000-0000-0000-0000-0000000000e1', 'manager', false, null, null) = 'ok',
  'the super admin approves a venue claim');
set local request.jwt.claim.aal = '';
reset role;
select pg_temp.check(private.account_role('00000000-0000-0000-0000-0000000000e1') = 'manager',
  'an approved venue claimant is a Manager');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.check(public.manager_update_venue('50000000-0000-0000-0000-0000000000e1', ' 5  Nile St ', 'https://hall.example',
                       'https://maps.app.goo.gl/hall2', 'https://instagram.com/LaughHall', null, 'Zamalek') = 'ok',
  'the venue Manager edits the venue');
select pg_temp.check((select name = 'Laugh Hall' and address = '5 Nile St' and area = 'Zamalek'
                      and instagram_url = 'https://www.instagram.com/LaughHall' and slug = 'laugh-hall-cairo'
                      from public.venues where id = '50000000-0000-0000-0000-0000000000e1'),
  'the edit is saved clean, name and link unchanged');
update public.venues set name = 'Renamed', city_id = city_id where id = '50000000-0000-0000-0000-0000000000e1';
select pg_temp.check((select name = 'Laugh Hall' from public.venues where id = '50000000-0000-0000-0000-0000000000e1'),
  'the venue Manager cannot rename the venue');
select pg_temp.check(public.manager_update_venue('50000000-0000-0000-0000-0000000000e2', null, null, 'https://maps.app.goo.gl/x', null, null, null) = 'forbidden',
  'a venue Manager cannot edit another venue');
select pg_temp.check(private.can_write_object('venues', '50000000-0000-0000-0000-0000000000e1/logo-1.webp')
                     and not private.can_write_object('venues', '50000000-0000-0000-0000-0000000000e2/logo-1.webp'),
  'a venue Manager uploads a logo only for their venue');
select pg_temp.check(public.manager_set_venue_logo('50000000-0000-0000-0000-0000000000e1',
                       'https://x.supabase.co/storage/v1/object/public/venues/50000000-0000-0000-0000-0000000000e1/logo-1.webp') = 'ok'
                     and public.manager_set_venue_logo('50000000-0000-0000-0000-0000000000e1', 'https://evil.example/x.png') = 'bad_value',
  'a venue Manager sets a logo from their venue folder only');
insert into public.shows (id, slug, title, starts_at, city_id, venue_id, zone, market_country_id, status)
values ('40000000-0000-0000-0000-0000000000e1', 'hall-night', 'Hall Night', now() + interval '5 days',
        '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-0000000000e1', 'local', '10000000-0000-0000-0000-000000000001', 'published');
update public.shows set status = 'published' where id = '40000000-0000-0000-0000-0000000000e1';
select pg_temp.check((select status = 'pending' from public.shows where id = '40000000-0000-0000-0000-0000000000e1'),
  'a show added by a venue Manager waits for review');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.check(public.manager_update_venue('50000000-0000-0000-0000-0000000000e1', null, null, 'https://maps.app.goo.gl/x', null, null, null) = 'forbidden',
  'someone else cannot edit the venue');
reset role;

-- Venue Managers add shows at their venue (8 Dec 2026): pending first, edits after approval flagged.
set local request.jwt.claim.sub = '';
insert into public.comedians (id, name, slug, status) values
  ('30000000-0000-0000-0000-0000000000e1', 'Free Comic', 'free-comic', 'published'),
  ('30000000-0000-0000-0000-0000000000e2', 'Managed Comic', 'managed-comic', 'published');
insert into public.profile_access (account_id, comedian_id, role, status)
values ('00000000-0000-0000-0000-0000000000e2', '30000000-0000-0000-0000-0000000000e2', 'manager', 'active');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into public.shows (id, slug, title, starts_at, city_id, venue_id, added_by_venue_id, zone, market_country_id, status)
values ('40000000-0000-0000-0000-0000000000e2', 'venue-night', 'Venue Night', now() + interval '6 days',
        '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-0000000000e2', '50000000-0000-0000-0000-0000000000e1',
        'local', '10000000-0000-0000-0000-000000000001', 'draft');
select pg_temp.check((select venue_id = '50000000-0000-0000-0000-0000000000e1' from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'a venue show is always at the Manager''s venue');
insert into public.show_performers (show_id, comedian_id, billing_order) values
  ('40000000-0000-0000-0000-0000000000e2', '30000000-0000-0000-0000-0000000000e1', 1),
  ('40000000-0000-0000-0000-0000000000e2', '30000000-0000-0000-0000-0000000000e2', 2);
select pg_temp.check((select link_status = 'accepted' from public.show_performers where show_id = '40000000-0000-0000-0000-0000000000e2' and comedian_id = '30000000-0000-0000-0000-0000000000e1')
                     and (select link_status = 'pending' from public.show_performers where show_id = '40000000-0000-0000-0000-0000000000e2' and comedian_id = '30000000-0000-0000-0000-0000000000e2'),
  'on a venue show, comedians nobody manages are listed at once and managed ones are asked');
update public.shows set status = 'published' where id = '40000000-0000-0000-0000-0000000000e2';
select pg_temp.check((select status = 'pending' and edit_flagged_at is null from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'a venue show waits for review');
select pg_temp.check(private.can_write_object('posters', 'venue/50000000-0000-0000-0000-0000000000e1/show-1.jpg')
                     and not private.can_write_object('posters', 'venue/50000000-0000-0000-0000-0000000000e2/show-1.jpg'),
  'a venue Manager uploads posters only for their venue');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e2';
do $$ begin
  insert into public.shows (slug, title, starts_at, city_id, added_by_venue_id, zone, market_country_id)
  values ('sneaky', 'Sneaky', now() + interval '6 days', '20000000-0000-0000-0000-000000000001',
          '50000000-0000-0000-0000-0000000000e1', 'local', '10000000-0000-0000-0000-000000000001');
  raise exception 'FAILED: someone added a show for another venue';
exception when insufficient_privilege then raise notice 'ok - only the venue''s Manager adds shows for it';
end $$;

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
update public.shows set status = 'published' where id = '40000000-0000-0000-0000-0000000000e2';
set local request.jwt.claim.aal = '';

set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
update public.shows set title = 'Venue Night Live', venue_id = '50000000-0000-0000-0000-0000000000e2'
 where id = '40000000-0000-0000-0000-0000000000e2';
select pg_temp.check((select title = 'Venue Night Live' and status = 'published' and venue_id = '50000000-0000-0000-0000-0000000000e1'
                             and edit_flagged_at is not null and edit_flag_fields = array['title']
                      from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'an edit after approval is live at once and flagged, the venue stays');
update public.shows set status = 'archived' where id = '40000000-0000-0000-0000-0000000000e2';
select pg_temp.check((select status = 'archived' and edit_flag_fields = array['status', 'title'] from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'a venue Manager archives their show, and it is flagged too');
update public.shows set edit_flagged_at = null, edit_flag_fields = null where id = '40000000-0000-0000-0000-0000000000e2';
select pg_temp.check((select edit_flagged_at is not null from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'a venue Manager cannot clear the flag');

set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claim.aal = 'aal2';
select pg_temp.check((select count(*) = 1 from jsonb_array_elements(public.admin_review_queue() -> 'pending') i
                      where i ->> 'type' = 'edits' and i ->> 'id' = '40000000-0000-0000-0000-0000000000e2'),
  'the review queue lists the edited show');
select pg_temp.check(public.admin_clear_show_flag('40000000-0000-0000-0000-0000000000e2') = 'ok', 'the super admin marks the edit as checked');
select pg_temp.check((select edit_flagged_at is null and edit_flag_fields is null from public.shows where id = '40000000-0000-0000-0000-0000000000e2'),
  'a checked show leaves the Edited shows list');
set local request.jwt.claim.aal = '';
reset role;

-- Booking by phone (2026-12-09): one way to book, and WhatsApp / Call taps counted as ticket clicks.
insert into public.shows (id, slug, title, starts_at, city_id, zone, market_country_id, status, ticket_url)
values ('40000000-0000-0000-0000-00000000ca11', 'phone-night', 'Phone Night', now() + interval '6 days',
        '20000000-0000-0000-0000-000000000001', 'local', '10000000-0000-0000-0000-000000000001', 'published', 'https://t.example.com/x');
update public.shows set booking_phone = '201012345678' where id = '40000000-0000-0000-0000-00000000ca11';
select pg_temp.check((select ticket_url is null and booking_phone = '201012345678' from public.shows where id = '40000000-0000-0000-0000-00000000ca11'),
  'setting a booking number clears the ticket link');
select public.record_page_stat('whatsapp_click', '40000000-0000-0000-0000-00000000ca11');
select public.record_page_stat('whatsapp_click', '40000000-0000-0000-0000-00000000ca11');
select public.record_page_stat('call_click', '40000000-0000-0000-0000-00000000ca11');
select pg_temp.check((select sum(count) = 2 from public.ticket_clicks where show_id = '40000000-0000-0000-0000-00000000ca11' and site = 'WhatsApp bookings')
                     and (select sum(count) = 1 from public.ticket_clicks where show_id = '40000000-0000-0000-0000-00000000ca11' and site = 'Phone calls')
                     and (select sum(count) = 3 from public.page_stats where entity_id = '40000000-0000-0000-0000-00000000ca11' and kind = 'ticket_click'),
  'WhatsApp and Call taps count as ticket clicks per way');
update public.shows set ticket_url = 'https://t.example.com/y' where id = '40000000-0000-0000-0000-00000000ca11';
select pg_temp.check((select booking_phone is null and ticket_url is not null from public.shows where id = '40000000-0000-0000-0000-00000000ca11'),
  'setting a ticket link clears the booking number');
select public.record_page_stat('whatsapp_click', '40000000-0000-0000-0000-00000000ca11');
select pg_temp.check((select sum(count) = 2 from public.ticket_clicks where show_id = '40000000-0000-0000-0000-00000000ca11' and site = 'WhatsApp bookings'),
  'WhatsApp taps are not counted for a show without a booking number');
do $$
begin
  update public.shows set booking_phone = '12ab' where id = '40000000-0000-0000-0000-00000000ca11';
  raise exception 'FAILED: a bad booking number was saved';
exception when check_violation then
  raise notice 'ok - a bad booking number is refused';
end $$;

-- Editable show links (Dina, 2026-12-15): the old link is kept and points to the show.
update public.shows set slug = 'renamed-show-link' where id = '40000000-0000-0000-0000-00000000ca11';
select pg_temp.check((select count(*) = 1 from public.show_old_slugs where show_id = '40000000-0000-0000-0000-00000000ca11'),
  'changing a show link keeps the old link');
update public.shows set title = title where id = '40000000-0000-0000-0000-00000000ca11';
select pg_temp.check((select count(*) = 1 from public.show_old_slugs where show_id = '40000000-0000-0000-0000-00000000ca11'),
  'saving a show without changing its link keeps the list as it is');
update public.shows set slug = (select slug from public.show_old_slugs where show_id = '40000000-0000-0000-0000-00000000ca11')
 where id = '40000000-0000-0000-0000-00000000ca11';
select pg_temp.check((select count(*) = 1 from public.show_old_slugs where show_id = '40000000-0000-0000-0000-00000000ca11' and slug = 'renamed-show-link'),
  'changing a show link back makes the first link live again');
select pg_temp.check(has_table_privilege('anon', 'public.show_old_slugs', 'select') and not has_table_privilege('anon', 'public.show_old_slugs', 'insert')
                     and not has_table_privilege('authenticated', 'public.show_old_slugs', 'delete'),
  'old show links can be read but not changed by visitors');

-- Favourite comedians (Dina, 2026-12-20): each member sees and changes only their own list.
reset role;
insert into public.comedians (id, name, slug, status) values
  ('30000000-0000-0000-0000-0000000000f1', 'Fav Pending', 'fav-pending', 'pending');
update public.comedians set status = 'published' where id = '30000000-0000-0000-0000-00000000000a';
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.favourites (comedian_id) values ('30000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) = 1 from public.favourites
                      where account_id = '00000000-0000-0000-0000-00000000000b'),
  'a member can save a published comedian');
do $$
begin
  insert into public.favourites (comedian_id) values ('30000000-0000-0000-0000-0000000000f1');
  raise exception 'FAILED: a member saved a comedian who is not published';
exception when insufficient_privilege then
  raise notice 'ok - a comedian who is not published cannot be saved';
end $$;
do $$
begin
  insert into public.favourites (account_id, comedian_id)
  values ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-00000000000a');
  raise exception 'FAILED: a member saved a favourite for someone else';
exception when insufficient_privilege then
  raise notice 'ok - a member cannot save favourites for someone else';
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select count(*) = 0 from public.favourites), 'a member cannot see other members'' favourites');
delete from public.favourites;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) = 1 from public.favourites), 'a member cannot remove other members'' favourites');
delete from public.favourites where comedian_id = '30000000-0000-0000-0000-00000000000a';
select pg_temp.check((select count(*) = 0 from public.favourites), 'a member can remove their own favourite');
reset role;
select pg_temp.check(not has_table_privilege('anon', 'public.favourites', 'select')
                     and not has_table_privilege('authenticated', 'public.favourites', 'update'),
  'visitors cannot read favourites and nobody can edit a row');

-- Favourite groups and venues (Dina, 2026-12-21): same rules as favourite comedians.
insert into public.comedy_groups (id, name, slug, status) values ('60000000-0000-0000-0000-0000000000f2', 'Fav Pending Group', 'fav-pending-group', 'pending');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.favourite_groups (group_id) select id from public.comedy_groups where slug = 'style-test';
insert into public.favourite_venues (venue_id) values ('50000000-0000-0000-0000-0000000000e1');
select pg_temp.check((select count(*) = 1 from public.favourite_groups) and (select count(*) = 1 from public.favourite_venues),
  'a member can save a published group and venue');
do $$
begin
  insert into public.favourite_groups (group_id) values ('60000000-0000-0000-0000-0000000000f2');
  raise exception 'FAILED: a member saved a group that is not published';
exception when insufficient_privilege then
  raise notice 'ok - a group that is not published cannot be saved';
end $$;
do $$
begin
  insert into public.favourite_venues (account_id, venue_id) values ('00000000-0000-0000-0000-00000000000a', '50000000-0000-0000-0000-0000000000e2');
  raise exception 'FAILED: a member saved a venue for someone else';
exception when insufficient_privilege then
  raise notice 'ok - a member cannot save venues for someone else';
end $$;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check((select count(*) = 0 from public.favourite_groups) and (select count(*) = 0 from public.favourite_venues),
  'a member cannot see other members'' favourite groups and venues');
delete from public.favourite_groups;
delete from public.favourite_venues;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.check((select count(*) = 1 from public.favourite_groups) and (select count(*) = 1 from public.favourite_venues),
  'a member cannot remove other members'' favourite groups and venues');
delete from public.favourite_groups;
delete from public.favourite_venues;
select pg_temp.check((select count(*) = 0 from public.favourite_groups) and (select count(*) = 0 from public.favourite_venues),
  'a member can remove their own favourite groups and venues');
reset role;
select pg_temp.check(not has_table_privilege('anon', 'public.favourite_groups', 'select')
                     and not has_table_privilege('anon', 'public.favourite_venues', 'select')
                     and not has_table_privilege('authenticated', 'public.favourite_venues', 'update'),
  'visitors cannot read favourite groups or venues');

rollback;
