import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function request(socketPath, method, path) {
  return new Promise((resolve, reject) => {
    const req = http.request({ socketPath, method, path }, async (res) => {
      try {
        const chunks = [];
        for await (const chunk of res) chunks.push(chunk);
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() });
      } catch (error) { reject(error); }
    });
    req.setTimeout(8000, () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    req.end();
  });
}

test("production HTTP serves liveness, rejects writes and disables image optimization", { timeout: 30000 }, async (t) => {
  const id = "invoice-test-" + randomUUID();
  const socket = process.platform === "win32" ? "\\\\.\\pipe\\" + id : join(tmpdir(), id + ".sock");
  const child = fork(new URL("./fixtures/production-http.mjs", import.meta.url), [socket], {
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", SUPABASE_PUBLISHABLE_KEY: "" },
  });
  const closed = once(child, "exit");
  t.after(async () => { child.kill(); await closed; });
  const ready = await Promise.race([once(child, "message"), closed]);
  assert.equal(ready[0], "ready");
  const result = await request(socket, "GET", "/api/health");
  assert.equal(result.status, 200);
  assert.match(result.headers["content-type"], /application\/json/);
  assert.match(result.headers["cache-control"], /no-store/);
  assert.deepEqual(JSON.parse(result.body), { status: "ok" });
  assert.equal((await request(socket, "POST", "/api/health")).status, 405);
  assert.equal((await request(socket, "GET", "/_next/image?url=%2Flogo.png&w=64&q=75")).status, 404);
  const unavailable = await request(socket, "POST", "/api/auth/code");
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.headers["cache-control"], /no-store/);
  assert.deepEqual(JSON.parse(unavailable.body), {
    error: { code: "AUTH_UNAVAILABLE", requestId: unavailable.headers["x-request-id"] },
  });
});
