-- Add Belgium (Brussels), and more cities in Germany (Düsseldorf, Frankfurt, Berlin) and Italy (Milan).
-- Requested by Dina 2026-12-17. Safe to run again: existing rows are left as they are.
-- Germany and Italy were in the starting seed; they are inserted here too in case they were removed.

insert into public.countries (code, name, region, is_market) values
  ('BE', 'Belgium', 'Europe', false),
  ('DE', 'Germany', 'Europe', false),
  ('IT', 'Italy', 'Europe', false)
on conflict (code) do nothing;

insert into public.cities (country_id, name, slug)
select c.id, v.name, v.slug
from (values
  ('BE', 'Brussels', 'brussels'),
  ('DE', 'Düsseldorf', 'dusseldorf'),
  ('DE', 'Frankfurt', 'frankfurt'),
  ('DE', 'Berlin', 'berlin'),
  ('IT', 'Milan', 'milan')
) as v(code, name, slug)
join public.countries c on c.code = v.code
on conflict (country_id, slug) do nothing;

-- Check: should list Belgium, Germany and Italy with their cities.
select c.name as country, string_agg(ci.name, ', ' order by ci.name) as cities
from public.countries c
left join public.cities ci on ci.country_id = c.id
where c.code in ('BE', 'DE', 'IT')
group by c.name
order by c.name;
