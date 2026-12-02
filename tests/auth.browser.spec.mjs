import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { getLocalSupabase } from "../scripts/local-supabase.mjs";

const stack = getLocalSupabase();
const admin = createClient(stack.API_URL, stack.SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function syntheticEmail() {
  return `billing-${randomUUID().slice(0, 12)}@example.com`;
}

async function provision(email) {
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) throw new Error("Could not provision a test user.");
  return data.user;
}

async function codeFromMail(email) {
  let messageId;
  await expect.poll(async () => {
    const result = await fetch(`${stack.MAILPIT_URL}/api/v1/messages`);
    if (!result.ok) return false;
    const { messages } = await result.json();
    messageId = messages.find((message) => message.To.some((item) => item.Address === email))?.ID;
    return !!messageId;
  }, { timeout: 10_000 }).toBe(true);

  const response = await fetch(`${stack.MAILPIT_URL}/api/v1/message/${messageId}`);
  const message = await response.json();
  const code = message.Text.match(/\b[0-9]{6}\b/)?.[0];
  if (!code) throw new Error("Mailpit did not capture a six-digit code.");
  return code;
}

function expiredSession(cookies) {
  const ordered = [...cookies].sort((left, right) => left.name.localeCompare(right.name, "en", { numeric: true }));
  const encoded = ordered.map(({ value }) => value).join("");
  const prefix = "base64-";
  if (!encoded.startsWith(prefix)) throw new Error("Expected a Supabase SSR session cookie.");
  const session = JSON.parse(Buffer.from(encoded.slice(prefix.length), "base64url").toString("utf8"));
  session.expires_at = 1;
  const expired = prefix + Buffer.from(JSON.stringify(session)).toString("base64url");
  let offset = 0;
  return ordered.map((cookie, index) => {
    const start = offset;
    offset += cookie.value.length;
    return { ...cookie, value: expired.slice(start, index === ordered.length - 1 ? undefined : offset) };
  });
}

test("keyboard and touch users can sign in and sign out with a real emailed code", async ({ page, context, request, isMobile, baseURL }, testInfo) => {
  const email = syntheticEmail();
  const user = await provision(email);
  let releaseRequest;
  const requestGate = new Promise((resolve) => { releaseRequest = resolve; });
  let requests = 0;

  try {
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/sign-in$/);
    await expect(page.getByRole("heading", { name: "Sign in to your workspace" })).toBeVisible();
    await expect(page.getByText("Example invoice check")).toBeVisible({ visible: !isMobile });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("sign-in.png"), scale: "css" });

    const emailField = page.getByRole("textbox", { name: "Work email" });
    await page.keyboard.press("Tab");
    await expect(emailField).toBeFocused();
    expect(await emailField.evaluate((element) => getComputedStyle(element.closest(".rt-TextFieldRoot")).outlineWidth)).toBe("2px");
    await expect(page.getByRole("link", { name: /Mailpit/ })).toHaveAttribute("href", "http://127.0.0.1:54324/");
    await emailField.fill(email);
    await page.route("**/api/auth/code", async (route) => {
      requests += 1;
      await requestGate;
      await route.continue();
    });

    try {
      const send = page.getByRole("button", { name: "Email me a code" });
      if (isMobile) await send.tap();
      else await emailField.press("Enter");
      await expect(page.getByRole("button", { name: "Requesting code…" })).toBeDisabled();
      await emailField.press("Enter");
      expect(requests).toBe(1);
    } finally {
      releaseRequest();
    }

    const field = page.getByRole("textbox", { name: "Sign-in code" });
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("autocomplete", "one-time-code");
    await expect(page.getByRole("button", { name: /Resend in/ })).toBeDisabled();
    await page.screenshot({ path: testInfo.outputPath("verify-code.png"), scale: "css" });

    const code = await codeFromMail(email);
    const invalid = code === "000000" ? "999999" : "000000";
    await field.fill(invalid);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("incorrect or has expired");
    await expect(field).toHaveValue(invalid);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await page.screenshot({ path: testInfo.outputPath("invalid-code.png"), scale: "css" });

    await field.fill(code);
    await field.press("Enter");
    await expect(page.getByRole("heading", { name: "Invoice reviews" })).toBeVisible();
    await page.getByRole("link", { name: "Account", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    const cookies = (await context.cookies()).filter(({ name }) => name.startsWith("invoice-session"));
    expect(cookies.length).toBeGreaterThan(0);
    expect(cookies.every(({ httpOnly, sameSite }) => httpOnly && sameSite === "Lax")).toBe(true);
    await page.reload();
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("workspace.png"), scale: "css" });

    const replay = await request.post("/api/auth/verify", { headers: { Origin: baseURL }, data: { email, code } });
    expect(replay.status()).toBe(401);
    expect(replay.headers()["set-cookie"]).toBeUndefined();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    expect((await context.cookies()).some(({ name }) => name.startsWith("invoice-session"))).toBe(false);
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto("/workspace/account");
    await expect(page).toHaveURL(/\/sign-in$/);
    await context.addCookies(expiredSession(cookies));
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/sign-in$/);
  } finally {
    releaseRequest();
    await admin.auth.admin.deleteUser(user.id);
  }
});

test("the sample review workspace supports search, filters, and accessible dialogs", async ({ page, isMobile, baseURL }, testInfo) => {
  const email = syntheticEmail();
  const user = await provision(email);
  const headers = { Origin: baseURL };
  try {
    expect((await page.request.post("/api/auth/code", { headers, data: { email } })).status()).toBe(202);
    const code = await codeFromMail(email);
    expect((await page.request.post("/api/auth/verify", { headers, data: { email, code } })).status()).toBe(200);

    await page.goto("/workspace");
    await expect(page.getByText("Sample data", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "2 invoices are blocked" })).toBeVisible();
    const queue = page.getByRole("region", { name: "Review queue" });
    await expect(queue.getByRole("status")).toHaveText("5 of 5 sample invoices");
    const blockedRow = queue.getByRole("row").filter({ hasText: "Northstar Studio" });
    await expect(blockedRow.getByText("Billed hours exceed approved time")).toBeVisible();
    await expect(blockedRow.getByText(isMobile ? "$19,200.00 USD" : "$19,200.00", { exact: true })).toBeVisible();
    await expect(blockedRow.getByText("Northstar Studio", { exact: true })).toBeInViewport();
    await expect(queue.getByRole("row").filter({ hasText: "Alder & Co." }).getByText("All checks passed")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("review-queue.png"), scale: "css", fullPage: true });
    const sheet = page.getByRole("dialog", { name: "Northstar Studio" });
    await page.getByRole("button", { name: "Review first blocker" }).click();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByText("152.00 h", { exact: true })).toBeVisible();
    await expect(sheet.getByText("160.00 h", { exact: true })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("review-details.png"), scale: "css", animations: "disabled" });
    await sheet.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(sheet.getByRole("button", { name: "Close" })).toBeInViewport();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();

    await queue.getByRole("button", { name: "Blocked 2" }).click();
    await expect(queue.getByRole("status")).toHaveText("2 of 5 sample invoices");
    const input = queue.getByRole("searchbox", { name: "Search invoices" });
    await input.fill("Meridian");
    await expect(queue.getByRole("heading", { name: "No matching invoices" })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("review-empty.png"), scale: "css", fullPage: true });
    await queue.getByRole("button", { name: "Clear filters" }).click();
    await expect(input).toBeFocused();
    await expect(queue.getByRole("status")).toHaveText("5 of 5 sample invoices");
    await input.fill("1048 northstar");
    const row = queue.getByRole("button", { name: /Review INV-1048/ });
    await expect(queue.getByRole("status")).toHaveText("1 of 5 sample invoices");
    if (isMobile) await row.tap(); else await row.press("Enter");

    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(sheet.getByText("152.00 h", { exact: true })).toBeVisible();
    await expect(sheet.getByText("160.00 h", { exact: true })).toBeVisible();
    await expect(sheet.getByText("Blocker", { exact: true })).toBeVisible();
    await expect(sheet.getByText("Warning", { exact: true })).toBeVisible();
    await expect(sheet.getByText("Passed", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(row).toBeFocused();

    const launcher = page.getByRole("button", { name: "Search workspace", exact: true });
    if (isMobile) await launcher.tap();
    else { await launcher.focus(); await page.keyboard.press("Control+k"); }
    const palette = page.getByRole("dialog", { name: "Search workspace" });
    const search = palette.getByRole("combobox");
    await expect(search).toBeFocused();
    await search.fill("unmatched");
    await expect(palette.getByRole("status")).toContainText("No pages or sample invoices");
    await search.fill("invoice");
    await search.press("ArrowDown");
    await search.press("ArrowDown");
    await expect(palette.getByRole("option", { selected: true })).toContainText("INV-1048");
    await page.screenshot({ path: testInfo.outputPath("command-palette.png"), scale: "css", animations: "disabled" });
    await search.press("Enter");
    await expect(sheet).toBeVisible();
    await page.reload();
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(page).toHaveURL(/\/workspace$/);
    await page.goto("/workspace?invoice=INV-0000");
    const unavailable = page.getByRole("main").getByRole("alert");
    await expect(unavailable).toContainText("This invoice link is unavailable");
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(unavailable).toBeHidden();
    await expect(input).toBeFocused();
    await expect(page).toHaveURL(/\/workspace$/);
    if (isMobile) {
      await page.setViewportSize({ width: 320, height: 680 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(blockedRow.getByText("Billed hours exceed approved time")).toBeVisible();
    }
  } finally {
    await admin.auth.admin.deleteUser(user.id);
  }
});

test("validation and network errors preserve the email and allow retry", async ({ page }) => {
  await page.goto("/sign-in");
  const emailField = page.getByRole("textbox", { name: "Work email" });
  const submit = page.getByRole("button", { name: "Email me a code" });
  const alert = page.getByRole("main").getByRole("alert");
  await emailField.fill("invalid");
  await submit.click();
  await expect(alert).toContainText("Enter a valid work email");
  await expect(emailField).toBeFocused();
  await expect(emailField).toHaveValue("invalid");

  const email = syntheticEmail();
  await emailField.fill(email);
  await page.route("**/api/auth/code", (route) => route.abort());
  await submit.click();
  await expect(alert).toContainText("Please try again");
  await expect(emailField).toHaveValue(email);
  await expect(submit).toBeEnabled();

  await page.unroute("**/api/auth/code");
  await page.route("**/api/auth/code", (route) => route.fulfill({ status: 503, json: { error: { code: "AUTH_UNAVAILABLE" } } }));
  await submit.click();
  await expect(alert).toContainText("pnpm dev:local");
  await expect(emailField).toHaveValue(email);
  await page.unroute("**/api/auth/code");
  await page.clock.install();
  await submit.click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.clock.fastForward(60_000);
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(page.getByRole("status")).toContainText("Code requested");
  await page.getByRole("button", { name: "Change email" }).click();
  await expect(emailField).toHaveValue(email);
  await expect(emailField).toBeFocused();
});

test("the HTTP boundary rejects untrusted writes and keeps identity responses consistent", async ({ request, context, page, baseURL }) => {
  const email = syntheticEmail();
  const user = await provision(email);
  try {
    const duplicate = await admin.auth.admin.createUser({ email, email_confirm: true });
    expect(duplicate.error?.code).toBe("email_exists");
    const publicClient = createClient(stack.API_URL, stack.PUBLISHABLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const newAccount = await publicClient.auth.signUp({ email: syntheticEmail(), password: randomUUID() });
    expect(newAccount.error?.code).toBe("signup_disabled");

    const codePath = "/api/auth/code";
    const allowed = { Origin: baseURL, "Content-Type": "application/json" };
    const cases = [
      [403, "ORIGIN_FORBIDDEN", { ...allowed, Origin: "https://another.example", "X-Forwarded-Host": new URL(baseURL).host }, { email }],
      [403, "ORIGIN_FORBIDDEN", { "Content-Type": "application/json" }, { email }],
      [415, "UNSUPPORTED_MEDIA_TYPE", { ...allowed, "Content-Type": "text/plain" }, JSON.stringify({ email })],
      [400, "INVALID_AUTH_INPUT", allowed, "{"],
      [400, "INVALID_AUTH_INPUT", allowed, { email, extra: true }],
      [413, "BODY_TOO_LARGE", allowed, { email: "a".repeat(3_000) }],
    ];
    for (const [status, code, headers, data] of cases) {
      const response = await request.post(codePath, { headers, data });
      expect(response.status()).toBe(status);
      const error = (await response.json()).error;
      expect(error.code).toBe(code);
      expect(response.headers()["x-request-id"]).toBe(error.requestId);
      expect(response.headers()["cache-control"]).toContain("no-store");
    }

    for (const address of [email, syntheticEmail(), email]) {
      const response = await request.post(codePath, { headers: allowed, data: { email: address } });
      expect(response.status()).toBe(202);
      expect(await response.json()).toEqual({ resendAfterSeconds: 60 });
    }

    const code = await codeFromMail(email);
    execFileSync("docker", ["exec", "-i", "supabase_db_invoice-compliance-saas", "psql", "-U", "postgres",
      "-v", "ON_ERROR_STOP=1", "-v", `test_user=${user.id}`], {
      input: `update auth.users set recovery_sent_at = now() - interval '11 minutes',
        confirmation_sent_at = now() - interval '11 minutes' where id = :'test_user'::uuid;\n`,
      stdio: ["pipe", "pipe", "pipe"],
    });
    const expired = await request.post("/api/auth/verify", { headers: allowed, data: { email, code } });
    expect(expired.status()).toBe(401);
    expect((await expired.json()).error.code).toBe("INVALID_CODE");

    await context.addCookies([{ name: "invoice-session", value: "unverified", url: baseURL }]);
    await page.goto("/workspace");
    await expect(page).toHaveURL(/\/sign-in$/);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await request.post("/api/auth/sign-out", { headers: allowed, data: {} });
      expect(response.status()).toBe(200);
    }
  } finally {
    await admin.auth.admin.deleteUser(user.id);
  }
});
