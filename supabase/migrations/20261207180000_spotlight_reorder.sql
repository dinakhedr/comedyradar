-- Admin > Spotlight: drag the "Live now" cards to change the homepage carousel order.
-- Saves the whole order in one go. p_ids must be exactly the visible live placements
-- (same list the page shows); if the list changed in the meantime it answers 'stale'.
create or replace function public.admin_reorder_placements(p_ids uuid[])
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[];
  v_n int;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  select coalesce(array_agg(sp.id order by sp.priority desc, s.starts_at), '{}') into v_ids
  from public.spotlight_placements sp join public.shows s on s.id = sp.show_id
  where now() between sp.starts_at and sp.ends_at and s.starts_at > now() and s.status = 'published'
    and not sp.is_hidden;
  v_n := coalesce(array_length(v_ids, 1), 0);
  if p_ids is null or coalesce(array_length(p_ids, 1), 0) <> v_n
     or (select count(distinct x) from unnest(p_ids) x) <> v_n
     or not (v_ids @> p_ids and p_ids @> v_ids) then
    return 'stale';
  end if;
  update public.spotlight_placements sp
  set priority = (v_n - array_position(p_ids, sp.id) + 1) * 10
  where sp.id = any(p_ids);
  return 'ok';
end;
$$;

revoke all on function public.admin_reorder_placements(uuid[]) from public;
grant execute on function public.admin_reorder_placements(uuid[]) to authenticated;
