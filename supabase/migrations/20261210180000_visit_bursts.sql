-- Robot bursts (Dina, 10 Dec 2026): on 9 Dec a data-centre robot in Virginia opened
-- 15 pages in 3 seconds, each with a new visitor code, and showed up as US visitors
-- from Google. Rule: when 5 or more different visitors from the same country and city,
-- with the same source, on a computer, arrive within 10 seconds, it is a robot. The
-- whole burst is removed (visits rows and their page_stats counts) and later views in
-- it are not counted. Phones are never treated as a burst (an Instagram post can bring
-- many real phone visits at once).
-- record_visit now returns 'burst' for such a view (else 'ok' or 'skip'), and /api/track
-- then leaves out the daily total (record_page_stat) too.

create index if not exists visits_at_idx on public.visits (at);

-- A burst that is still going on: later matching computer views are left out too,
-- and each one keeps the burst open for another 10 seconds.
create table if not exists private.visit_bursts (
  country text not null,
  city text not null default '',
  source text not null,
  until timestamptz not null,
  primary key (country, city, source)
);
alter table private.visit_bursts enable row level security;
revoke all on private.visit_bursts from public, anon, authenticated;

drop function if exists public.record_visit(text, uuid, text, text, text, text, text, text);

create function public.record_visit(
  p_kind text, p_id uuid, p_ip text, p_browser text, p_country text, p_city text, p_source text, p_device text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Africa/Cairo')::date;
  v_salt text;
  v_visitor text;
  v_country text := case when upper(p_country) ~ '^[A-Z]{2}$' then upper(p_country) end;
  v_city text := nullif(left(btrim(p_city), 80), '');
  v_source text := case when p_source in ('instagram', 'facebook', 'google', 'whatsapp', 'tiktok', 'youtube', 'x',
                                          'other_search', 'comedy_radar', 'other_site', 'direct') then p_source else 'direct' end;
  v_device text := case when p_device in ('phone', 'tablet', 'computer') then p_device else 'computer' end;
  v_others int;
begin
  if p_id is null or p_kind not in ('comedian_view', 'group_view', 'show_view', 'tour_view', 'ticket_click') then
    return 'skip';
  end if;
  if not (
    (p_kind = 'comedian_view' and exists (select 1 from public.comedians where id = p_id and status = 'published'))
    or (p_kind = 'group_view' and exists (select 1 from public.comedy_groups where id = p_id and status = 'published'))
    or (p_kind = 'tour_view' and exists (select 1 from public.tours where id = p_id and status = 'published'))
    or (p_kind in ('show_view', 'ticket_click')
        and exists (select 1 from public.shows where id = p_id and status in ('published', 'sold_out', 'cancelled')))
  ) then
    return 'skip';
  end if;

  if coalesce(p_ip, '') <> '' then
    insert into private.visit_salts (day, salt)
    values (v_day, gen_random_uuid()::text || gen_random_uuid()::text)
    on conflict (day) do nothing;
    delete from private.visit_salts where day < v_day;
    select salt into v_salt from private.visit_salts where day = v_day;
    v_visitor := left(encode(sha256(convert_to(
      v_salt || '|' || left(p_ip, 64) || '|' || left(coalesce(p_browser, ''), 300), 'UTF8')), 'hex'), 16);
  end if;

  -- Robot burst check (computers only).
  if v_device = 'computer' and v_country is not null and v_visitor is not null then
    delete from private.visit_bursts where until < now() - interval '1 hour';
    update private.visit_bursts b set until = now() + interval '10 seconds'
    where b.country = v_country and b.city = coalesce(v_city, '') and b.source = v_source and b.until > now();
    if found then
      return 'burst';
    end if;
    select count(distinct v.visitor) into v_others
    from public.visits v
    where v.at > now() - interval '10 seconds'
      and v.country = v_country
      and v.city is not distinct from v_city
      and v.source = v_source
      and v.device = 'computer'
      and v.visitor is distinct from v_visitor;
    if v_others >= 4 then
      -- Take the burst's earlier rows back out, with their daily totals.
      with gone as (
        delete from public.visits v
        where v.at > now() - interval '10 seconds'
          and v.country = v_country
          and v.city is not distinct from v_city
          and v.source = v_source
          and v.device = 'computer'
        returning v.kind, v.entity_id, v.day
      ), agg as (
        select kind, entity_id, day, count(*) as n from gone group by 1, 2, 3
      )
      update public.page_stats ps
      set count = greatest(ps.count - agg.n, 0)
      from agg
      where ps.kind = agg.kind and ps.entity_id = agg.entity_id and ps.day = agg.day;
      insert into private.visit_bursts (country, city, source, until)
      values (v_country, coalesce(v_city, ''), v_source, now() + interval '10 seconds')
      on conflict (country, city, source) do update set until = excluded.until;
      return 'burst';
    end if;
  end if;

  insert into public.visits (kind, entity_id, visitor, country, city, source, device)
  values (p_kind, p_id, v_visitor, v_country, v_city, v_source, v_device);
  return 'ok';
end;
$$;

revoke all on function public.record_visit(text, uuid, text, text, text, text, text, text) from public;
grant execute on function public.record_visit(text, uuid, text, text, text, text, text, text) to anon, authenticated;
