"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Client-side by necessity: invite/recovery links put the session in the URL
// *fragment* (`#access_token=...`) rather than a query param, because
// admin.inviteUserByEmail doesn't support the PKCE `?code=` flow a server
// route handler could read -- fragments are never sent to the server at
// all, only readable here in the browser. Signup-confirmation links use
// `?code=`, which this also handles, so one page covers both.
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function completeAuth() {
      const supabase = createClient();
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const queryType = url.searchParams.get("type");

      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");
      const hashType = hashParams.get("type");

      let sessionError: { message: string } | null = null;

      if (accessToken && refreshToken) {
        ({ error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        }));
      } else if (code) {
        ({ error: sessionError } = await supabase.auth.exchangeCodeForSession(code));
      } else {
        router.replace("/login");
        return;
      }

      if (sessionError) {
        setError(sessionError.message);
        return;
      }

      const type = hashType ?? queryType;
      router.replace(type === "invite" || type === "recovery" ? "/auth/set-password" : "/");
    }

    completeAuth();
  }, [router]);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <p className="text-sm text-muted-foreground">
        {error ? <span className="text-destructive">{error}</span> : "Signing you in…"}
      </p>
    </main>
  );
}
