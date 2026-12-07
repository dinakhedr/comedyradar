-- Instagram followers: rebuild the last 30 days once from Instagram's daily
-- "new followers" insight. Rebuilt days are marked estimated (Instagram does not
-- report unfollows per day), and never overwrite a real daily count.

alter table public.instagram_daily
  add column if not exists estimated boolean not null default false;

alter table public.instagram_status
  add column if not exists backfilled_at timestamptz,
  add column if not exists backfill_note text check (char_length(backfill_note) <= 300);

grant select, insert, update on public.instagram_daily to service_role;
grant select, insert, update on public.instagram_status to service_role;

create or replace function public.admin_instagram(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_super_admin() then
    return null;
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 800 then
    return null;
  end if;
  return jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', day, 'followers', followers, 'posts', posts, 'estimated', estimated) order by day)
      from public.instagram_daily
      where day between p_from and p_to
    ), '[]'::jsonb),
    'before', (
      select followers from public.instagram_daily
      where day < p_from
      order by day desc
      limit 1
    ),
    'status', (
      select jsonb_build_object(
        'checked_at', checked_at, 'ok', ok, 'message', message, 'username', username,
        'token_since', token_since, 'token_ends', token_ends,
        'backfilled_at', backfilled_at, 'backfill_note', backfill_note)
      from public.instagram_status
      where id = 1
    )
  );
end;
$$;

revoke all on function public.admin_instagram(date, date) from public, anon;
grant execute on function public.admin_instagram(date, date) to authenticated;
