import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/types";

const ROLE_HOME: Record<string, string> = {
  landlord: "/landlord/dashboard",
  tenant: "/tenant/dashboard",
  vendor: "/vendor/dashboard",
};

const ROLE_PREFIX: Record<string, string> = {
  landlord: "/landlord",
  tenant: "/tenant",
  vendor: "/vendor",
};

function redirectTo(request: NextRequest, pathname: string, fallback: NextResponse) {
  // Never redirect a path to itself -- that's how a missing/undelayed
  // profile row used to turn into an infinite redirect loop between two
  // auth-gated pages instead of just rendering something.
  if (request.nextUrl.pathname === pathname) return fallback;
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  return NextResponse.redirect(url);
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isAuthRoute = path.startsWith("/login") || path.startsWith("/signup");
  const isProtectedRoute =
    path.startsWith("/landlord") || path.startsWith("/tenant") || path.startsWith("/vendor");

  if (!user) {
    if (isProtectedRoute) return redirectTo(request, "/login", supabaseResponse);
    return supabaseResponse;
  }

  // From here on, `user` is authenticated. Any path that cares about role
  // (auth pages, "/", and role-gated pages) needs the profile row.
  if (isAuthRoute || path === "/" || isProtectedRoute) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    // No profile row is unexpected (the signup trigger should always create
    // one), but rather than loop between "/login" and itself, just let the
    // request through so there's a page to look at instead of a crash.
    if (!profile) {
      if (isProtectedRoute) return redirectTo(request, "/", supabaseResponse);
      return supabaseResponse;
    }

    const home = ROLE_HOME[profile.role];

    if (isAuthRoute || path === "/") {
      return redirectTo(request, home, supabaseResponse);
    }

    const allowedPrefix = ROLE_PREFIX[profile.role];
    if (!path.startsWith(allowedPrefix)) {
      return redirectTo(request, home, supabaseResponse);
    }
  }

  return supabaseResponse;
}
