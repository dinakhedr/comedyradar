-- Add Morocco, Tunisia and Algeria (tour destinations) with their cities. Requested by Dina 2026-12-05.
-- Already applied to the live database; safe to run again.
-- Flags come from the country code (emoji on the site, flag-icons on social images): no code change needed.

insert into public.countries (code, name, region, is_market) values
  ('MA', 'Morocco', 'North Africa', false),
  ('TN', 'Tunisia', 'North Africa', false),
  ('DZ', 'Algeria', 'North Africa', false)
on conflict (code) do nothing;

insert into public.cities (country_id, name, slug)
select c.id, v.name, v.slug
from (values
  ('MA', 'Marrakech', 'marrakech'),
  ('MA', 'Rabat', 'rabat'),
  ('MA', 'Casablanca', 'casablanca'),
  ('MA', 'Tanger', 'tanger'),
  ('TN', 'Tunis', 'tunis'),
  ('TN', 'Sfax', 'sfax'),
  ('DZ', 'Algiers', 'algiers')
) as v(code, name, slug)
join public.countries c on c.code = v.code
on conflict (country_id, slug) do nothing;
