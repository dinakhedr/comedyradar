-- Shows can be archived (Dina, 8 Dec 2026): hidden from the site like a draft, kept out of
-- the main lists. Its own file: a new enum value can only be used after this commits.
alter type public.show_status add value if not exists 'archived';
