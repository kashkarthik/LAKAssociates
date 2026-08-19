@AGENTS.md

# LAK Associates Property Management Portal

Property management portal for LAK Associates (landlords, tenants, and — in
Phase 2 — service providers). See `.claude/plans/scalable-spinning-fern.md`
in the original working session for the full Phase 1 build plan; this file
is the quick-reference for anyone (human or agent) picking the code back up.

## Stack

Next.js (App Router, Server Actions) + Supabase (Postgres, Auth, Storage,
Realtime), deployed on Vercel. No separate backend service — all data
access goes through Supabase from Server Actions/Server Components.

## Conventions

- **RLS is the real security boundary, not application code.** Every table
  has Row-Level Security policies (see `supabase/migrations/`). Route
  guards (`middleware.ts`, `lib/auth/roles.ts`) are UX, not security —
  never skip writing/updating an RLS policy when adding a table or column
  that needs access control.
- **Roles**: `landlord`, `tenant`, `vendor` (Phase 2). Signup is
  landlord-only (`/signup`); tenants and vendors are invited by a landlord
  (`lib/actions/invite.ts`), which creates their auth user via the admin
  client and fires the `profiles` auto-create trigger. A user's role can
  never be self-changed (see the `prevent_role_self_change` trigger in
  `0001_profiles.sql`).
- **Server Actions over API routes.** CRUD lives in `lib/actions/*.ts` as
  `"use server"` functions, called directly from forms
  (`useActionState`) or client event handlers. Every action follows the
  `ActionState = { error: string | null }` return shape from
  `lib/actions/types.ts` so `useActionState` call sites stay consistent —
  keep new actions on this pattern.
- **No nested/embedded Supabase selects** (e.g. `properties.select("*, units(*)")`).
  The hand-authored `lib/supabase/types.ts` doesn't encode real foreign-key
  `Relationships`, so embedded selects silently type as `never`. Do two
  flat queries and join in JS instead (see `app/landlord/dashboard/page.tsx`
  for the pattern). Once a live Supabase project exists, regenerate this
  file with `npx supabase gen types typescript --project-id <ref>` — after
  that, embedded selects become safe to use and this restriction can be
  dropped.
- **shadcn/ui on Base UI** (not Radix) — components compose via a `render`
  prop, not `asChild`. For a link that should look like a button, style
  the `<Link>` directly with `buttonVariants(...)` rather than wrapping it
  in `<Button render={...}>` (Base UI's own docs warn against rendering
  links through Button, since it forces button semantics onto an `<a>`).
- **Service-role client** (`lib/supabase/admin.ts`) is for privileged,
  server-only operations only (currently: inviting tenants/vendors).
  Never import it into a Client Component or anything reachable from one.

## Local setup

1. Copy `.env.local.example` to `.env.local`.
2. Create a Supabase project at supabase.com, then from Settings > API
   fill in `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   and `SUPABASE_SERVICE_ROLE_KEY`.
3. Run the migrations in `supabase/migrations/` against that project in
   order (Supabase SQL Editor, pasting each file, or `supabase db push`
   with the Supabase CLI once linked to the project).
4. In Supabase Auth settings, make sure "Enable email confirmations" and
   the invite email template are configured — the tenant invite flow
   depends on Supabase's invite email being deliverable.
5. `npm run dev`, then sign up at `/signup` to create the first landlord
   account.

## Known follow-ups (not blocking)

- `middleware.ts` uses Next's deprecated-but-still-supported "middleware"
  convention; Next 16 wants a rename to `proxy.ts`
  (`npx @next/codemod@canary middleware-to-proxy .`, run on a clean git
  tree). Purely cosmetic warning today, not a build error.
- `lib/supabase/types.ts` is hand-authored; regenerate from the live
  Supabase project once it exists (see above) and the nested-select
  restriction above goes away.
