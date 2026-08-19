# LAK Associates Property Management Portal

Phase 1 MVP: landlord + tenant portal with properties, maintenance
requests, lease documents, and 1:1 chat. See `CLAUDE.md` for architecture
and coding conventions.

## 1. Create a Supabase project

1. Go to [supabase.com](https://supabase.com), sign up/log in, and create a
   new project (any name/region/database password — save the password
   somewhere safe, you won't need it day-to-day since the app connects via
   API keys, not a direct DB password).
2. Once the project is ready, go to **Settings > API**. You'll need three
   values from that page for step 2 below: **Project URL**, the
   **`anon` `public`** key, and the **`service_role`** key (click "reveal"
   — keep this one secret, it bypasses all security rules).

## 2. Configure environment variables

```bash
cp .env.local.example .env.local
```

Open `.env.local` and paste in the three values from step 1:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## 3. Run the database migrations

In the Supabase dashboard, open **SQL Editor**, and run each file in
`supabase/migrations/` **in order** (0001, 0002, 0003…) — paste the file's
contents into a new query and click Run. This creates every table,
security policy, and file-storage bucket the app needs.

(If you're comfortable with the command line instead: install the
[Supabase CLI](https://supabase.com/docs/guides/cli), run
`supabase login`, `supabase link --project-ref your-project-ref`, then
`supabase db push` from this directory to apply all migrations at once.)

## 4. Turn on tenant invite emails

Tenants don't sign up themselves — a landlord invites them from inside the
app, which sends an email through Supabase Auth. In the Supabase
dashboard under **Authentication > Emails**, confirm the "Invite user"
template is enabled (it is by default). For a real go-live, also set up a
custom SMTP sender under **Authentication > Settings** so invite emails
don't land in spam / hit Supabase's low free-tier sending limits.

## 5. Run it locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), click "Create a
landlord account," and sign up — that's your first (and, for now, only)
way in. From the landlord dashboard you can add a property and invite a
tenant to a unit, which is how the first tenant account gets created.

## 6. Deploy

1. Push this project to a GitHub repo.
2. Go to [vercel.com/new](https://vercel.com/new), import the repo.
3. In the Vercel project's **Environment Variables** settings, add the
   same three variables from `.env.local` (step 2).
4. Deploy. Vercel gives you a `*.vercel.app` URL immediately.
5. To use `portal.lakassoc.com`: in the Vercel project's **Domains**
   settings, add `portal.lakassoc.com`, then add the CNAME record it gives
   you in your GoDaddy DNS settings for lakassoc.com. Once DNS propagates
   (usually minutes, sometimes longer), the portal is live at that
   subdomain. Add a "Property Management" tab/button on the main GoDaddy
   site linking to it.

## What's built vs. what's next

**Phase 1 (this build):** landlord + tenant roles, properties/units,
tenant invites, maintenance requests with category dropdown, lease
document upload/download, real-time 1:1 chat per maintenance request.

**Phase 2 (not built yet):** service-provider role, vendor quote
submission/negotiation, three-way chat once a vendor is assigned, and
rent payments via Stripe Connect. The database schema already has room
for all of this (see `quotes` table and `assigned_vendor_id` column) so
it's additive, not a rebuild.

**Separate, later effort:** the home-search/MLS feature needs an IDX
data license through a local MLS board before any development makes
sense — see the earlier conversation for provider options (iHomefinder,
IDX Broker).
