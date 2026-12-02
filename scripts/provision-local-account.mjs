import { createClient } from "@supabase/supabase-js";
import { parseEmail } from "../src/modules/auth/validation.ts";
import { getLocalSupabase } from "./local-supabase.mjs";

const email = parseEmail(process.argv[2]);
if (!email || process.argv.length !== 3) {
  console.error("Usage: pnpm dev:account billing@example.com");
  process.exit(1);
}

try {
  const stack = getLocalSupabase();
  const client = createClient(stack.API_URL, stack.SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.admin.createUser({ email, email_confirm: true });
  if (error?.code === "email_exists") console.log("This local account already exists.");
  else if (error) throw error;
  else console.log("Local account created. Sign in and read the code in Mailpit.");
} catch {
  console.error("Could not provision the local account. Check that your local Supabase stack is running.");
  process.exitCode = 1;
}
