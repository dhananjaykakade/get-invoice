import { execFileSync } from "node:child_process";

let localStack;

function runSupabase(...args) {
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("Run this command through a repository pnpm script.");
  return execFileSync(process.execPath, [pnpm, "--package=supabase@2.108.0", "dlx", "supabase", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function getLocalSupabase() {
  if (localStack) return localStack;
  const status = runSupabase("status", "-o", "json");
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

export function ensureLocalSupabase() {
  if (process.platform === "win32" && !process.env.DOCKER_CONTEXT && !process.env.DOCKER_HOST) {
    try {
      execFileSync("docker", ["info"], { stdio: "ignore" });
    } catch {
      try {
        execFileSync("docker", ["--context", "desktop-linux", "info"], { stdio: "ignore" });
        process.env.DOCKER_CONTEXT = "desktop-linux";
      } catch {
        throw new Error("Start Docker Desktop and run pnpm dev:local again.");
      }
    }
  }

  try {
    return getLocalSupabase();
  } catch {
    console.log("Starting the local database and mail inbox…");
    runSupabase("start");
    return getLocalSupabase();
  }
}
