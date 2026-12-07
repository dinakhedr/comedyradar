-- Instagram followers on the super admin Insights tab.
-- Once a day the website asks Instagram for the @comedy_radar numbers and keeps
-- one row per Cairo day. Only the website's server writes here (with the secret
-- key, which skips RLS); nobody can read the tables directly. The super admin
-- reads them through admin_instagram().

create table if not exists public.instagram_daily (
  day date primary key,
  followers integer not null check (followers >= 0),
  follows integer check (follows >= 0),
  posts integer check (posts >= 0),
  saved_at timestamptz not null default now()
);

alter table public.instagram_daily enable row level security;
revoke all on public.instagram_daily from anon, authenticated;

-- One row: the last time the website asked Instagram, and how it went.
-- token_tag is a short fingerprint of the access token (never the token itself),
-- so the website can tell when a new token was added.
create table if not exists public.instagram_status (
  id smallint primary key default 1 check (id = 1),
  checked_at timestamptz not null default now(),
  ok boolean not null,
  message text check (char_length(message) <= 300),
  username text check (char_length(username) <= 60),
  token_tag text check (token_tag ~ '^[0-9a-f]{12}$'),
  token_since date,
  token_ends date
);

alter table public.instagram_status enable row level security;
revoke all on public.instagram_status from anon, authenticated;

-- Followers per day between two Cairo days, the last count before the period
-- (for the change), and the status. Null unless the caller is the super admin.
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
      select jsonb_agg(jsonb_build_object('day', day, 'followers', followers, 'posts', posts) order by day)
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
        'token_since', token_since, 'token_ends', token_ends)
      from public.instagram_status
      where id = 1
    )
  );
end;
$$;

revoke all on function public.admin_instagram(date, date) from public, anon;
grant execute on function public.admin_instagram(date, date) to authenticated;
