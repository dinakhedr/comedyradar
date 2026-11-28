-- Comedy Radar: the Spotlight "New placement" picker lists every upcoming
-- published show (it used to stop at the next 20). Search still filters by title.
create or replace function public.admin_spotlight_shows(p_q text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when not private.is_super_admin() then null else coalesce((
    select jsonb_agg(jsonb_build_object('id', s.id, 'title', s.title, 'starts_at', s.starts_at, 'city', c.name) order by s.starts_at)
    from public.shows s
    join public.cities c on c.id = s.city_id
    where s.status = 'published' and s.starts_at > now()
      and (nullif(btrim(coalesce(p_q, '')), '') is null or s.title ilike '%' || btrim(p_q) || '%')), '[]'::jsonb) end;
$$;
