import { execFileSync } from "node:child_process";

let localStack;

export function getLocalSupabase() {
  if (localStack) return localStack;
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("Run this command through a repository pnpm script.");

  const status = execFileSync(process.execPath, [pnpm, "--package=supabase@2.108.0", "dlx", "supabase", "status", "-o", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stack = JSON.parse(status);
  for (const name of ["API_URL", "MAILPIT_URL", "DB_URL"]) {
    const url = new URL(stack[name]);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      throw new Error("This command requires the local Supabase stack.");
    }
  }
  localStack = stack;
  return localStack;
}
