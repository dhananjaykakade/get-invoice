import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { parseEmail } from "../src/modules/auth/validation.ts";
import { ensureLocalSupabase } from "./local-supabase.mjs";

const address = parseEmail(process.argv[2] ?? "billing@example.com");
if (!address || process.argv.length > 3) {
  console.error("Usage: pnpm dev:local [email]");
  process.exit(1);
}

try {
  const stack = ensureLocalSupabase();
  const provision = fileURLToPath(new URL("./provision-local-account.mjs", import.meta.url));
  execFileSync(process.execPath, ["--experimental-strip-types", provision, address], { stdio: "inherit" });

  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  console.log("Agency workspace: http://localhost:3000/sign-in");
  console.log(`Local inbox: ${stack.MAILPIT_URL}`);
  const server = spawn(process.execPath, [next, "dev", "--hostname", "localhost", "--port", "3000"], {
    stdio: "inherit",
    env: { ...process.env, APP_ORIGIN: "http://localhost:3000", SUPABASE_URL: stack.API_URL,
      SUPABASE_PUBLISHABLE_KEY: stack.PUBLISHABLE_KEY, INVOICE_DATABASE_URL: stack.DB_URL,
      INVOICE_RENDERER: "docker", REMINDER_SMTP_URL: "", REMINDER_MAILPIT_URL: stack.MAILPIT_URL },
  });
  server.once("error", () => { console.error("Next.js could not start."); process.exitCode = 1; });
  server.once("exit", (code) => { process.exitCode = code ?? 1; });
} catch {
  console.error("Local setup failed. Start Docker, then run pnpm run supabase start to see the provider diagnostics.");
  process.exitCode = 1;
}
