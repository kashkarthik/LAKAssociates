import "server-only";
import Stripe from "stripe";

// Lazily constructed: a top-level `new Stripe(...)` throws immediately if
// STRIPE_SECRET_KEY is unset, and Next.js evaluates route/action modules
// during `next build` even when the route is never called -- that would
// break the entire build before Stripe is configured. Deferring construction
// until a request actually needs it means the app builds and runs fine
// without Stripe set up; only the payments features themselves fail (with a
// clear error) until the env vars are in place.
let cached: Stripe | null = null;

export function getStripe(): Stripe {
  if (!cached) {
    cached = new Stripe(process.env.STRIPE_SECRET_KEY!);
  }
  return cached;
}
