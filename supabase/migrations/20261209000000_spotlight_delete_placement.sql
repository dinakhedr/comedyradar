-- Admin > Spotlight: the trash icon deletes a placement for good (live,
-- scheduled, hidden or ended). Its views and clicks go with it.
create or replace function public.admin_delete_placement(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;
  delete from public.spotlight_placements where id = p_id;
  return case when found then 'deleted' else 'not_found' end;
end;
$$;

revoke all on function public.admin_delete_placement(uuid) from public;
grant execute on function public.admin_delete_placement(uuid) to authenticated;
