-- Run once in the Supabase SQL Editor, after 002_members_only.sql. Safe to run again.
-- Adds price range, Wi-Fi, charging stations and a Google Maps link to cafes.
begin;

alter table public.cafes
  add column if not exists price_range text not null default '',
  add column if not exists wifi boolean,       -- empty means "not confirmed"
  add column if not exists charging boolean,
  add column if not exists maps_url text not null default '';
alter table public.cafes drop constraint if exists cafes_maps_url_check;
alter table public.cafes add constraint cafes_maps_url_check
  check (maps_url = '' or maps_url like 'https://%');

-- New columns must be added at the end of the view.
create or replace view public.cafe_listing with (security_invoker = true) as
select c.id, c.name, b.name as barangay, t.name as type, c.address, c.hours, c.delivery,
       c.description, c.image_url, c.verified, c.is_sample,
       round(avg(r.rating), 1) as rating, count(r.id)::int as review_count,
       c.latitude, c.longitude, c.last_verified_at,
       c.price_range, c.wifi, c.charging, c.maps_url
from public.cafes c
join public.barangays b on b.id = c.barangay_id
join public.cafe_types t on t.id = c.type_id
left join public.reviews r on r.cafe_id = c.id and r.status = 'visible'
where c.status = 'published'
group by c.id, b.name, t.name;

commit;
