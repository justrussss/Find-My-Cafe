-- Run 3rd. Generated from js/data.js.
insert into public.barangays (name) values
  ('Almanza Dos'),
  ('Almanza Uno'),
  ('B.F. International Village'),
  ('Daniel Fajardo'),
  ('Elias Aldana'),
  ('Ilaya'),
  ('Manuyo Dos'),
  ('Manuyo Uno'),
  ('Pamplona Dos'),
  ('Pamplona Tres'),
  ('Pamplona Uno'),
  ('Pilar'),
  ('Pulang Lupa Dos'),
  ('Pulang Lupa Uno'),
  ('Talon Dos'),
  ('Talon Tres'),
  ('Talon Kuatro'),
  ('Talon Singko'),
  ('Talon Uno'),
  ('Zapote')
on conflict do nothing;

insert into public.cafe_types (name) values
  ('Full-Service Café'),
  ('Coffee and Pastry Café'),
  ('Bakery Café'),
  ('Specialty Coffee Shop'),
  ('Grab-and-Go Coffee Shop'),
  ('Dessert Café'),
  ('Healthy Café'),
  ('Neighborhood Café'),
  ('Study Café'),
  ('Work Café'),
  ('Lifestyle Café'),
  ('Aesthetic Café'),
  ('Roastery Café'),
  ('Themed Café'),
  ('Cat Café'),
  ('Book Café'),
  ('Board-Game Café'),
  ('Garden Café'),
  ('Brunch Café'),
  ('All-Day Café'),
  ('Bistro Café'),
  ('Drive-Thru Coffee Shop'),
  ('Coffee Kiosk'),
  ('Tea and Coffee House'),
  ('Vegan Café'),
  ('Organic Café'),
  ('Artisan Café'),
  ('Luxury Café'),
  ('Outdoor Café'),
  ('Internet Café')
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Bean Club Coffee', b.id, t.id, '498, 1592 Alabang-Zapote Road, Almanza Uno, Las Piñas City, Metro Manila, Philippines', 'Please confirm with the café', 'Foodpanda (listed in prototype, availability unverified)',
  'A neighborhood café featured in the original G8 prototype. The prototype describes it as a relaxed place for coffee, refreshments, and time with friends.',
  'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1000&q=85', false
from public.barangays b, public.cafe_types t where b.name = 'Almanza Uno' and t.name = 'Neighborhood Café'
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Sample Café 02', b.id, t.id, '', 'To be added', 'Not specified',
  'Editable demonstration listing. Replace this text with a verified description of a café in Pilar.',
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1000&q=85', true
from public.barangays b, public.cafe_types t where b.name = 'Pilar' and t.name = 'Specialty Coffee Shop'
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Sample Café 03', b.id, t.id, '', 'To be added', 'Not specified',
  'Editable demonstration listing. Add a real café name, opening hours, address, and other verified information.',
  'https://images.unsplash.com/photo-1445116572660-236099ec97a0?auto=format&fit=crop&w=1000&q=85', true
from public.barangays b, public.cafe_types t where b.name = 'Talon Uno' and t.name = 'Study Café'
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Sample Café 04', b.id, t.id, '', 'To be added', 'Not specified',
  'Editable demonstration listing. This entry shows how a coffee and pastry café can appear in the directory.',
  'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=1000&q=85', true
from public.barangays b, public.cafe_types t where b.name = 'Pamplona Tres' and t.name = 'Coffee and Pastry Café'
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Sample Café 05', b.id, t.id, '', 'To be added', 'Not specified',
  'Editable demonstration listing. Replace this with a verified bakery café in Almanza Dos.',
  'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1000&q=85', true
from public.barangays b, public.cafe_types t where b.name = 'Almanza Dos' and t.name = 'Bakery Café'
on conflict do nothing;

insert into public.cafes (name, barangay_id, type_id, address, hours, delivery, description, image_url, is_sample)
select 'Sample Café 06', b.id, t.id, '', 'To be added', 'Not specified',
  'Editable demonstration listing. Add a real café and its verified details when available.',
  'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&w=1000&q=85', true
from public.barangays b, public.cafe_types t where b.name = 'Zapote' and t.name = 'Dessert Café'
on conflict do nothing;
