-- Settings > Homepage (Dina, 2026-12-12): two homepage timings become settings.
--   track_lock_s  seconds the lock stays on each comedian in Comedians to track (1 to 5, one decimal, default 1.9)
--   venue_dial_s  seconds the Venues dial stays on each venue (2 to 10, one decimal, default 3.5)
-- Everything else in admin_save_setting is unchanged.

insert into public.site_settings (key, value)
values ('track_lock_s', to_jsonb(1.9)), ('venue_dial_s', to_jsonb(3.5))
on conflict (key) do nothing;

create or replace function public.admin_save_setting(p_key text, p_value jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_int int;
  v_dec numeric;
begin
  if not private.is_super_admin() then
    return 'forbidden';
  end if;

  if p_key in ('coming_up_count', 'track_count', 'tours_count', 'venues_count', 'spotlight_slides', 'new_signal_days', 'coming_up_scan_s') then
    if jsonb_typeof(p_value) <> 'number' then
      return 'bad_value';
    end if;
    v_int := (p_value #>> '{}')::numeric::int;
    if (p_key = 'coming_up_count' and v_int not between 4 and 24)
       or (p_key = 'track_count' and v_int not between 3 and 12)
       or (p_key = 'tours_count' and v_int not between 2 and 12)
       or (p_key = 'venues_count' and v_int not between 3 and 12)
       or (p_key = 'spotlight_slides' and v_int not between 1 and 10)
       or (p_key = 'new_signal_days' and v_int not between 1 and 30)
       or (p_key = 'coming_up_scan_s' and v_int not between 10 and 90) then
      return 'bad_value';
    end if;
    p_value := to_jsonb(v_int);
  elsif p_key in ('track_lock_s', 'venue_dial_s') then
    if jsonb_typeof(p_value) <> 'number' then
      return 'bad_value';
    end if;
    v_dec := round((p_value #>> '{}')::numeric, 1);
    if (p_key = 'track_lock_s' and v_dec not between 1 and 5)
       or (p_key = 'venue_dial_s' and v_dec not between 2 and 10) then
      return 'bad_value';
    end if;
    p_value := to_jsonb(v_dec);
  elsif p_key = 'default_city' then
    if jsonb_typeof(p_value) <> 'string'
       or not exists (select 1 from public.cities c join public.countries co on co.id = c.country_id
                      where c.slug = p_value #>> '{}' and co.code = 'EG') then
      return 'bad_value';
    end if;
  else
    return 'bad_value';
  end if;

  insert into public.site_settings (key, value, updated_by, updated_at)
  values (p_key, p_value, (select auth.uid()), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  return 'ok';
end;
$$;
