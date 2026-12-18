-- Dashboard overview redesign (Dina, 18 Dec 2026): the 30-day chart of page views and
-- ticket clicks needs the daily numbers, not only the totals that my_page_stats gives.
-- Same rules as my_page_stats: only pages the signed-in account can manage.
create or replace function public.my_page_stats_daily(p_since date)
returns table (day date, kind text, entity_id uuid, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.day, s.kind, s.entity_id, sum(s.count)::bigint
  from public.page_stats s
  where s.day >= p_since
    and private.is_active_account()
    and case s.kind
          when 'comedian_view' then private.can_manage_comedian(s.entity_id)
          when 'group_view' then private.can_manage_group(s.entity_id)
          when 'tour_view' then private.can_manage_tour(s.entity_id)
          else private.can_manage_show(s.entity_id)
        end
  group by s.day, s.kind, s.entity_id;
$$;
revoke all on function public.my_page_stats_daily(date) from public;
grant execute on function public.my_page_stats_daily(date) to authenticated;
