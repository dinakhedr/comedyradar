-- Add Switzerland (Geneva), Austria (Vienna), Sweden (Malmö, Stockholm, Gothenburg) and Turkey (Istanbul).
-- Requested by Dina 2026-12-22. Safe to run again: existing rows are left as they are.

insert into public.countries (code, name, region, is_market) values
  ('CH', 'Switzerland', 'Europe', false),
  ('AT', 'Austria', 'Europe', false),
  ('SE', 'Sweden', 'Europe', false),
  ('TR', 'Turkey', 'Europe', false)
on conflict (code) do nothing;

insert into public.cities (country_id, name, slug)
select c.id, v.name, v.slug
from (values
  ('CH', 'Geneva', 'geneva'),
  ('AT', 'Vienna', 'vienna'),
  ('SE', 'Malmö', 'malmo'),
  ('SE', 'Stockholm', 'stockholm'),
  ('SE', 'Gothenburg', 'gothenburg'),
  ('TR', 'Istanbul', 'istanbul')
) as v(code, name, slug)
join public.countries c on c.code = v.code
on conflict (country_id, slug) do nothing;

-- Check: should list Austria, Sweden, Switzerland and Turkey with their cities.
select c.name as country, string_agg(ci.name, ', ' order by ci.name) as cities
from public.countries c
left join public.cities ci on ci.country_id = c.id
where c.code in ('CH', 'AT', 'SE', 'TR')
group by c.name
order by c.name;
