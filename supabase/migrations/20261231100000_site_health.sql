-- Needs attention on the admin Overview (Dina, 31 Dec 2026): warn the same day when
-- an automatic Instagram save is missed, show whether Google can find the site, and
-- how full the free Supabase plan is.

-- 1. When the schedule itself last saved the followers. checked_at also moves when the
--    super admin opens Insights, which hid 9 days of blocked schedule runs in December.
alter table public.instagram_status add column if not exists auto_at timestamptz;
update public.instagram_status set auto_at = now() where auto_at is null;

-- 2. The last Google Search Console check (one row).
create table if not exists public.google_status (
  id smallint primary key default 1 check (id = 1),
  checked_at timestamptz not null default now(),
  ok boolean not null,
  message text check (char_length(message) <= 300),
  report jsonb
);
alter table public.google_status enable row level security;
revoke all on public.google_status from anon, authenticated;
-- This project gives service_role no access to new tables by default.
grant select, insert, update on public.google_status to service_role;

-- 3. Everything the new cards need, super admin only.
create or replace function public.admin_site_health()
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
  return jsonb_build_object(
    'instagram_auto_at', (select auto_at from public.instagram_status where id = 1),
    'google', (select jsonb_build_object('checked_at', checked_at, 'ok', ok, 'message', message, 'report', report)
               from public.google_status where id = 1),
    'db_bytes', pg_catalog.pg_database_size(pg_catalog.current_database()),
    'file_bytes', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects)
  );
end;
$$;
revoke all on function public.admin_site_health() from public, anon;
grant execute on function public.admin_site_health() to authenticated;
