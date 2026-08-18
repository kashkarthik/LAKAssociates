// Dev utility: prints a working auth action link (invite/recovery/magiclink)
// without sending an email -- bypasses Supabase's low default email rate
// limit while testing locally. Usage:
//   node --env-file=.env.local scripts/generate-auth-link.mjs recovery tenant@example.com
//   node --env-file=.env.local scripts/generate-auth-link.mjs invite newtenant@example.com
import { createClient } from "@supabase/supabase-js";

const [, , type, email] = process.argv;

if (!type || !email || !["invite", "recovery", "magiclink"].includes(type)) {
  console.error("Usage: node --env-file=.env.local scripts/generate-auth-link.mjs <invite|recovery|magiclink> <email>");
  process.exit(1);
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const { data, error } = await supabase.auth.admin.generateLink({
  type,
  email,
  options: { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
});

if (error) {
  console.error("Failed:", error.message);
  process.exit(1);
}

console.log("\nOpen this URL in your browser:\n");
console.log(data.properties.action_link);
console.log();
