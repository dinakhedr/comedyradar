-- Add Syria (tour destination) with Aleppo, Damascus, Suwayda, Hama and Homs. Requested by Dina 2026-12-02.
-- Already applied to the live database; safe to run again.
-- The flag comes from the country code: the flag-icons package (social images) already draws the
-- new Syrian flag (green, white, black with three red stars).

insert into public.countries (code, name, region, is_market) values
  ('SY', 'Syria', 'Levant', false)
on conflict (code) do nothing;

insert into public.cities (country_id, name, slug)
select c.id, v.name, v.slug
from (values
  ('SY', 'Aleppo', 'aleppo'),
  ('SY', 'Damascus', 'damascus'),
  ('SY', 'Suwayda', 'suwayda'),
  ('SY', 'Hama', 'hama'),
  ('SY', 'Homs', 'homs')
) as v(code, name, slug)
join public.countries c on c.code = v.code
on conflict (country_id, slug) do nothing;
