-- Run 2nd. Row Level Security: this is what protects the data and enforces 2FA.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Admin AND signed in with a 2FA code.
create function public.is_admin_2fa() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- True if the user has no 2FA, or has 2FA and used it for this session.
create function public.mfa_satisfied() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified');
$$;

alter table public.profiles   enable row level security;
alter table public.barangays  enable row level security;
alter table public.cafe_types enable row level security;
alter table public.cafes      enable row level security;
alter table public.reviews    enable row level security;
alter table public.favorites  enable row level security;

revoke all on public.profiles, public.barangays, public.cafe_types, public.cafes,
  public.reviews, public.favorites, public.cafe_listing from anon, authenticated;
grant select on public.barangays, public.cafe_types, public.cafes, public.reviews, public.cafe_listing to anon, authenticated;
grant select on public.profiles to authenticated;
-- Only display_name can be changed from the browser, never role.
grant update (display_name) on public.profiles to authenticated;
grant insert, update, delete on public.cafes, public.reviews to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant all on public.profiles, public.barangays, public.cafe_types, public.cafes,
  public.reviews, public.favorites, public.cafe_listing to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

create policy "read own profile or admin" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin_2fa());
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid() and public.mfa_satisfied()) with check (id = auth.uid());

create policy "public read" on public.barangays for select using (true);
create policy "public read" on public.cafe_types for select using (true);

-- anon has no admin rights, so it gets its own policy without the admin check.
create policy "read published" on public.cafes for select using (status = 'published');
create policy "admin read all (2FA)" on public.cafes for select to authenticated using (public.is_admin_2fa());
create policy "admin insert (2FA)" on public.cafes for insert to authenticated with check (public.is_admin_2fa());
create policy "admin update (2FA)" on public.cafes for update to authenticated
  using (public.is_admin_2fa()) with check (public.is_admin_2fa());
create policy "admin delete (2FA)" on public.cafes for delete to authenticated using (public.is_admin_2fa());

create policy "read visible" on public.reviews for select using (status = 'visible');
create policy "read own" on public.reviews for select to authenticated
  using (user_id = auth.uid() or public.is_admin_2fa());
create policy "insert own" on public.reviews for insert to authenticated
  with check (user_id = auth.uid() and status = 'visible' and public.mfa_satisfied());
create policy "update own" on public.reviews for update to authenticated
  using (user_id = auth.uid() and status = 'visible' and public.mfa_satisfied())
  with check (user_id = auth.uid() and status = 'visible');
create policy "delete own" on public.reviews for delete to authenticated
  using (user_id = auth.uid() and status = 'visible' and public.mfa_satisfied());
create policy "admin moderate (2FA)" on public.reviews for update to authenticated
  using (public.is_admin_2fa()) with check (public.is_admin_2fa());

create policy "read own" on public.favorites for select to authenticated using (user_id = auth.uid());
create policy "insert own" on public.favorites for insert to authenticated
  with check (user_id = auth.uid() and public.mfa_satisfied());
create policy "delete own" on public.favorites for delete to authenticated
  using (user_id = auth.uid() and public.mfa_satisfied());
