# FindMyCoffee

A café directory for Las Piñas City. Search cafés by barangay, type, Wi-Fi and charging, browse them on a map, and save favorites.

## Features
- Public homepage with a map of Las Piñas barangays
- Members-only Explore page with search, filters, a café map and café details
- Favorites, "Report wrong info" and "Suggest a café"
- A photo gallery for every café
- Sign up, sign in, password reset and optional two-factor authentication (2FA)
- Account page with profile, 2FA, password change and account deletion
- Privacy notice

Built with HTML, CSS and JavaScript, [Supabase](https://supabase.com) for accounts and data, and [Leaflet](https://leafletjs.com) for the map.

## Setup
1. Create a project at https://supabase.com.
2. In the **SQL Editor**, run these files in order:
   1. `supabase/schema.sql`
   2. `supabase/policies.sql`
   3. `supabase/seed.sql`
   4. `supabase/migrations/002_members_only.sql`
   5. `supabase/migrations/003_cafe_amenities.sql`
   6. `supabase/migrations/004_five_types_google_rating.sql`
   7. `supabase/migrations/005_cafe_suggestions.sql`
3. In **Project Settings > API**, copy the project URL and the **anon / publishable** key into `js/config.js`.
   Never put the service role (secret) key in the website.
4. In **Authentication > Multi-Factor**, make sure TOTP is enabled.
5. In **Authentication > URL Configuration**, set the Site URL to your site's address and add
   `<your address>/**` to the Redirect URLs.

## Run it locally
The pages must be served by a web server; opening `index.html` directly will not work.

```
python -m http.server 5500 --bind 127.0.0.1
```

Then open http://localhost:5500 and use `http://localhost:5500` as the Site URL in step 5.

## Deploy
The site is static, so it can be hosted on Vercel or any static host.
On Vercel, import the repository, choose **Other** as the framework, and leave the build command empty.
No environment variables are needed. Add the deployed address to the Supabase URL Configuration.

## Adding cafés
Add or edit rows in the `cafes` table using the Supabase **Table Editor**.
User reports are in the `cafe_reports` table, and suggested cafés in `cafe_suggestions`. The setup includes sample cafés only.

## Optional
- **CAPTCHA:** add a Cloudflare Turnstile site key to `js/config.js` and turn on CAPTCHA protection in Supabase.
- **Email:** confirmation and password reset emails go through Mailjet's free SMTP.
  Set it up in **Authentication > Emails > SMTP Settings** (host `in-v3.mailjet.com`, port 587).

## Not built yet
Writing reviews.

Map data © OpenStreetMap contributors (ODbL).
