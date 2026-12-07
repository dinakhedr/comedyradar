-- The website's server writes the Instagram follower counts with the secret key
-- (service_role). This project does not give service_role access to new tables
-- by default, so grant it here. anon and authenticated still have no access.
grant select, insert, update on public.instagram_daily to service_role;
grant select, insert, update on public.instagram_status to service_role;
