import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/types";

export async function getCurrentProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();

  return profile;
}

/**
 * Server-side guard for pages. Middleware already blocks cross-role access
 * at the routing layer, but pages call this too so a page rendered directly
 * (e.g. during a race on role change) never trusts the URL alone.
 */
export async function requireRole(role: UserRole) {
  const profile = await getCurrentProfile();

  if (!profile) redirect("/login");
  if (profile.role !== role) redirect(`/${profile.role}/dashboard`);

  return profile;
}
