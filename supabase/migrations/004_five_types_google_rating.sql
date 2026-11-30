-- Run once in the Supabase SQL Editor, after 003_cafe_amenities.sql. Safe to run again.
-- 1. Cuts the cafe types down to five: Aesthetic, Internet, Study/Work, Themed, Grab and Go.
-- 2. Adds the Google rating from the group's research doc (separate from member reviews).
begin;

-- Keep the five types, renaming two of them.
update public.cafe_types set name = 'Study/Work Café' where name = 'Study Café';
update public.cafe_types set name = 'Grab and Go Café' where name in ('Grab-and-Go Coffee Shop', 'Grab-and-Go Café');
insert into public.cafe_types (name) values
  ('Aesthetic Café'), ('Internet Café'), ('Study/Work Café'), ('Themed Café'), ('Grab and Go Café')
on conflict do nothing;

-- Cafes on an old type move to Aesthetic for now. The cafe import then sets the right type.
update public.cafes set type_id = (select id from public.cafe_types where name = 'Aesthetic Café')
where type_id in (select id from public.cafe_types where name not in
  ('Aesthetic Café', 'Internet Café', 'Study/Work Café', 'Themed Café', 'Grab and Go Café'));
delete from public.cafe_types where name not in
  ('Aesthetic Café', 'Internet Café', 'Study/Work Café', 'Themed Café', 'Grab and Go Café');

-- Google rating, for example 4.8. Empty means no rating yet.
alter table public.cafes add column if not exists google_rating numeric(2,1);
alter table public.cafes drop constraint if exists cafes_google_rating_check;
alter table public.cafes add constraint cafes_google_rating_check
  check (google_rating between 1 and 5);

-- New columns must be added at the end of the view.
create or replace view public.cafe_listing with (security_invoker = true) as
select c.id, c.name, b.name as barangay, t.name as type, c.address, c.hours, c.delivery,
       c.description, c.image_url, c.verified, c.is_sample,
       round(avg(r.rating), 1) as rating, count(r.id)::int as review_count,
       c.latitude, c.longitude, c.last_verified_at,
       c.price_range, c.wifi, c.charging, c.maps_url,
       c.google_rating
from public.cafes c
join public.barangays b on b.id = c.barangay_id
join public.cafe_types t on t.id = c.type_id
left join public.reviews r on r.cafe_id = c.id and r.status = 'visible'
where c.status = 'published'
group by c.id, b.name, t.name;

commit;
