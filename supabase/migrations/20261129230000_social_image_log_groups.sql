-- Social images: the Solo show image can now be made for a show by a group or
-- comedy club (e.g. Cairo Comedy Club). The activity log accepts a group id
-- too (same function, same arguments): a comedian id logs on the comedian,
-- a group id logs on the group.
create or replace function public.admin_log_social_image(
  p_comedian_id uuid, p_template text, p_first_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_type text := 'comedian';
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;

  select name into v_name from public.comedians where id = p_comedian_id;
  if v_name is null then
    select name into v_name from public.comedy_groups where id = p_comedian_id;
    v_type := 'group';
  end if;
  if v_name is null then
    return 'not_found';
  end if;

  insert into public.activity_log (account_id, action, entity_type, entity_id, details)
  values (
    (select auth.uid()),
    'generate_social_image',
    v_type,
    p_comedian_id,
    jsonb_build_object(
      'name', v_name,
      'template', left(coalesce(p_template, ''), 40),
      'first_name', nullif(left(btrim(coalesce(p_first_name, '')), 40), '')
    )
  );
  return 'ok';
end;
$$;

revoke all on function public.admin_log_social_image(uuid, text, text) from public, anon;
grant execute on function public.admin_log_social_image(uuid, text, text) to authenticated;
