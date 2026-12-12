import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { clerk, clerkSetup, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import pg from "pg";
import { getLocalSupabase } from "../scripts/local-supabase.mjs";
import { exampleInvoice, tinyPng } from "./fixtures/invoice-data.mjs";

const secretKey = process.env.CLERK_SECRET_KEY;
const publishableKey = process.env.CLERK_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasDevClerk = process.env.CLERK_E2E === "1" && Boolean(secretKey?.startsWith("sk_test_") && publishableKey?.startsWith("pk_test_"));
test.use({ trace: "off" });

const invoiceDay = (daysFromNow) => new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);

async function clerkApi(path, { method, body }) {
  return fetch(`https://api.clerk.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${secretKey}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
}

test("signed-out freelancer navigation keeps the agency sign-in separate", async ({ page }) => {
  await page.goto("/freelancer/create");
  await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
  await expect(page.getByRole("heading", { name: "Create your first invoice" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Create invoice", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Agency workspace" })).toHaveAttribute("href", "/sign-in");
  await page.goto("/freelancer/history");
  await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
  await expect(page.getByRole("table", { name: "Invoice history results" })).toHaveCount(0);
});

test.describe("Clerk development flow", () => {
  test.skip(!hasDevClerk, "Opt in with CLERK_E2E=1 and development Clerk keys with Google enabled.");
  test.beforeAll(async () => {
    await clerkSetup({ publishableKey, secretKey, dotenv: false });
  });

  test("Google sign-in starts the OAuth redirect", async ({ page, isMobile }, testInfo) => {
    test.setTimeout(45_000);
    await setupClerkTestingToken({ page });
    await page.goto("/freelancer/sign-in");
    const google = page.getByRole("button", { name: /continue with google/i });
    await expect(google).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("textbox", { name: "Email address" })).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`google-sign-in-${testInfo.project.name}.png`), scale: "css" });

    await page.route("https://accounts.google.com/**", (route) => route.abort());
    const handoff = page.waitForRequest((request) => new URL(request.url()).hostname === "accounts.google.com");
    if (isMobile) await google.tap();
    else await google.press("Enter");
    const target = new URL((await handoff).url());
    expect(target.protocol).toBe("https:");
    expect(target.searchParams.get("redirect_uri")).toBeTruthy();
  });

  test("freelancer payment reminders send once after review", async ({ page, browser, baseURL, isMobile }, testInfo) => {
    test.setTimeout(120_000);
    const suffix = randomUUID().slice(0, 8);
    const email = `reminder-${suffix}+clerk_test@example.com`;
    const recipient = `client-${suffix}@example.test`;
    const response = await clerkApi("users", { method: "POST", body: { email_address: [email], skip_password_requirement: true } });
    expect(response.ok).toBe(true);
    const { id: accountId } = await response.json();
    const origin = { Origin: baseURL };
    const { MAILPIT_URL: mailpit } = getLocalSupabase();
    async function messagesTo(address) {
      const result = await fetch(`${mailpit}/api/v1/messages?limit=100`, { signal: AbortSignal.timeout(5_000) });
      expect(result.ok).toBe(true);
      const { messages } = await result.json();
      return messages.filter((message) => message.To.some((to) => to.Address === address));
    }
    async function publish(number, dueDate, address) {
      const response = await page.request.post("/api/freelancer/documents", {
        headers: origin,
        data: { invoice: { ...exampleInvoice, number, invoiceDate: invoiceDay(-20), dueDate, client: { ...exampleInvoice.client, email: address } } },
      });
      expect(response.status()).toBe(200);
      return (await response.json()).id;
    }
    try {
      await setupClerkTestingToken({ page });
      await page.goto("/freelancer/sign-in");
      await clerk.signIn({ page, emailAddress: email });
      await expect(page).toHaveURL(/\/freelancer\/create\/?$/);
      const overdue = await publish("INV-FOLLOWUP", invoiceDay(-5), recipient);
      const upcomingEmail = `upcoming-${suffix}@example.test`;
      const upcoming = await publish("INV-UPCOMING", invoiceDay(7), upcomingEmail);
      await publish("INV-NO-EMAIL", invoiceDay(7), "");
      await page.goto("/freelancer/history");

      const missing = page.getByRole("row").filter({ hasText: "INV-NO-EMAIL" });
      await missing.getByRole("button", { name: "Remind client" }).click();
      const dialog = page.getByRole("dialog", { name: "Send payment reminder" });
      await expect(dialog.getByRole("alert")).toContainText("This saved invoice has no client email");
      await expect(dialog.getByRole("button", { name: "Send reminder" })).toHaveCount(0);
      await dialog.getByRole("button", { name: "Close" }).click();

      const overdueRow = page.getByRole("row").filter({ hasText: "INV-FOLLOWUP" });
      const review = overdueRow.getByRole("button", { name: "Remind client" });
      if (isMobile) await review.tap();
      else await review.press("Enter");
      await expect(dialog.getByText(recipient, { exact: true })).toBeVisible();
      await expect(dialog).toContainText("Payment reminder for invoice INV-FOLLOWUP");
      await expect(dialog).toContainText("USD 1,853.20");
      expect(await messagesTo(recipient)).toHaveLength(0);
      await page.screenshot({
        path: testInfo.outputPath(`freelancer-reminder-${testInfo.project.name}.png`),
        scale: "css",
        animations: "disabled",
      });
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await expect(dialog).toBeHidden();
      if (!isMobile) await expect(review).toBeFocused();
      expect(await messagesTo(recipient)).toHaveLength(0);

      await review.click();
      const url = `/api/freelancer/documents/${overdue}/reminder`;
      const sendRequest = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith(url));
      await dialog.getByRole("button", { name: "Send reminder" }).click();
      const { key } = (await sendRequest).postDataJSON();
      await expect(dialog).toBeHidden();
      await expect(page.getByText("Reminder sent.", { exact: true })).toBeVisible();
      const replay = await page.request.post(url, { headers: origin, data: { key } });
      expect(await replay.json()).toEqual({ state: "sent" });
      const duplicate = await page.request.post(url, { headers: origin, data: { key: randomUUID() } });
      expect(duplicate.status()).toBe(429);
      expect((await duplicate.json()).error.code).toBe("REMINDER_RECENT");
      await expect.poll(async () => (await messagesTo(recipient)).length).toBe(1);
      const [sent] = await messagesTo(recipient);
      const mail = await (await fetch(`${mailpit}/api/v1/message/${sent.ID}`)).json();
      expect(mail.Subject).toBe("Payment reminder for invoice INV-FOLLOWUP");
      expect(mail.Text).toContain("USD 1,853.20");
      expect(mail.Text).not.toMatch(/https?:\/\//);
      expect(mail.Attachments ?? []).toHaveLength(0);

      const upcomingRow = page.getByRole("row").filter({ hasText: "INV-UPCOMING" });
      await upcomingRow.getByRole("button", { name: "Remind client" }).click();
      await expect(dialog.getByText(upcomingEmail, { exact: true })).toBeVisible();
      const upcomingUrl = `/api/freelancer/documents/${upcoming}/reminder`;
      expect((await page.request.post(upcomingUrl, { data: { key: randomUUID() } })).status()).toBe(403);
      await page.route(`**${upcomingUrl}`, (route) => route.fulfill({ json: { state: "failed" } }), { times: 1 });
      await dialog.getByRole("button", { name: "Send reminder" }).click();
      await expect(dialog.getByRole("alert")).toContainText("The mail service rejected the reminder");
      await expect(dialog.getByRole("button", { name: "Send reminder" })).toBeEnabled();
      await dialog.getByRole("button", { name: "Cancel" }).click();

      const upcomingKey = randomUUID();
      const deliveries = await Promise.all(Array.from({ length: 2 }, () =>
        page.request.post(upcomingUrl, { headers: origin, data: { key: upcomingKey } })));
      expect(deliveries.map((delivery) => delivery.status())).toEqual([200, 200]);
      const states = await Promise.all(deliveries.map((delivery) => delivery.json()));
      expect(states.every(({ state }) => ["sent", "pending"].includes(state))).toBe(true);
      expect(states.some(({ state }) => state === "sent")).toBe(true);
      await expect.poll(async () => (await messagesTo(upcomingEmail)).length).toBe(1);

      await upcomingRow.getByRole("button", { name: "Mark paid" }).click();
      await expect(upcomingRow.getByText("Paid", { exact: true })).toBeVisible();
      await expect(upcomingRow.getByRole("button", { name: "Remind client" })).toHaveCount(0);
      const paid = await page.request.post(upcomingUrl, { headers: origin, data: { key: randomUUID() } });
      expect(paid.status()).toBe(409);
      expect((await paid.json()).error.code).toBe("INVOICE_PAID");

      const signedOut = await browser.newContext({ baseURL });
      try {
        expect((await signedOut.request.post(url, { headers: origin, data: { key: randomUUID() } })).status()).toBe(401);
      } finally {
        await signedOut.close();
      }
    } finally {
      expect((await clerkApi(`users/${encodeURIComponent(accountId)}`, { method: "DELETE" })).ok).toBe(true);
    }
  });

  test("a new verified freelancer goes straight to the editor and previews an invoice", async ({ browser, page, baseURL, isMobile }, testInfo) => {
    test.setTimeout(165_000);
    const previewUrl = "/api/freelancer/preview";
    const documentsUrl = "/api/freelancer/documents";
    const contactsUrl = "/api/freelancer/contacts";
    const signedOut = await page.request.post(previewUrl, { headers: { Origin: baseURL }, data: { invoice: exampleInvoice } });
    expect(signedOut.status()).toBe(401);
    expect((await signedOut.json()).error.code).toBe("AUTH_REQUIRED");
    expect((await page.request.post(documentsUrl, { headers: { Origin: baseURL }, data: { invoice: exampleInvoice } })).status()).toBe(401);
    expect((await page.request.get(contactsUrl)).status()).toBe(401);

    const email = `freelancer-${randomUUID().slice(0, 12)}+clerk_test@example.com`;
    const userResponse = await clerkApi("users", { method: "POST", body: { email_address: [email], skip_password_requirement: true } });
    expect(userResponse.ok, `Clerk test user creation returned ${userResponse.status}`).toBe(true);
    const { id } = await userResponse.json();
    try {
      await setupClerkTestingToken({ page });
      await page.goto("/freelancer/sign-in?redirect_url=%2Fworkspace");
      await clerk.signIn({ page, emailAddress: email });
      await expect(page).toHaveURL(/\/freelancer\/create\/?$/, { timeout: 20_000 });
      await expect(page.getByRole("heading", { name: "Create invoice", exact: true })).toBeVisible();
      const workspace = page.getByRole("navigation", { name: "Freelancer workspace" });
      const historyLink = workspace.getByRole("link", { name: "Invoice history" });
      if (isMobile) await historyLink.tap();
      else await historyLink.press("Enter");
      await expect(page.getByRole("heading", { name: "No saved invoices yet" })).toBeVisible();
      await expect(historyLink).toHaveAttribute("aria-current", "page");
      await page.screenshot({ path: testInfo.outputPath(`invoice-history-empty-${testInfo.project.name}.png`), scale: "css" });
      await page.getByRole("link", { name: "Create your first invoice" }).click();
      await expect(page.getByRole("region", { name: "Invoice preview" })).toContainText("Enter your invoice details");
      await expect(page.getByLabel("Invoice number")).toHaveAttribute("placeholder", "e.g. INV-001");
      await expect(page.getByLabel("Invoice number")).toHaveValue("");
      await expect(page.getByLabel("Due date")).toHaveAccessibleDescription("The last day your client can pay on time.");
      await page.screenshot({ path: testInfo.outputPath(`freelancer-empty-${testInfo.project.name}.png`), scale: "css" });
      const invoiceNumber = page.getByLabel("Invoice number");
      if (isMobile) await invoiceNumber.tap();
      else await page.locator("#invoice-details > summary").press("Tab");
      await expect(invoiceNumber).toBeFocused();
      await expect(invoiceNumber).toHaveCSS("outline-style", "none");
      await expect(page.locator(".freelancer-input:focus-within")).toHaveCSS("outline-width", "2px");
      await page.locator("#invoice-details").screenshot({ path: testInfo.outputPath(`freelancer-focus-${testInfo.project.name}.png`), scale: "css" });
      if (isMobile) {
        await page.locator("#invoice-details").screenshot({ path: testInfo.outputPath("freelancer-details-mobile.png"), scale: "css" });
      }
      const sections = page.getByRole("navigation", { name: "Invoice sections" });
      const company = sections.getByRole("link", { name: "Company and client" });
      if (isMobile) await company.tap();
      else await company.press("Enter");
      await expect(page).toHaveURL(/#invoice-parties$/);
      await expect(page.getByLabel("Company name", { exact: true })).toHaveAccessibleDescription("Use your own name if you bill as an individual.");
      await expect(page.getByLabel("Company email")).toHaveAttribute("placeholder", "e.g. hello@northline.example");
      await expect(page.getByLabel("Company email")).toHaveValue("");
      await expect(page.getByLabel("Description", { exact: true })).toHaveAttribute("placeholder", "e.g. Homepage design and two rounds of revisions");
      await expect(page.getByText("Set up your agency", { exact: true })).toHaveCount(0);
      expect((await page.request.get("/api/invoices/agencies")).status()).toBe(401);

      const foreign = await page.request.post(previewUrl, { headers: { Origin: "https://example.com" }, data: { invoice: exampleInvoice } });
      expect(foreign.status()).toBe(403);
      expect((await foreign.json()).error.code).toBe("ORIGIN_FORBIDDEN");

      const preview = page.getByRole("button", { name: "Preview invoice" });
      const editorAlert = page.getByRole("main").getByRole("alert");
      await expect(preview).toHaveCSS("background-color", "rgb(21, 84, 72)");
      if (isMobile) await preview.tap();
      else await preview.press("Enter");
      await expect(editorAlert).toContainText("Enter an invoice number, company name, client name");

      await page.getByLabel("Company name", { exact: true }).fill(exampleInvoice.company.name);
      await page.getByLabel("Phone", { exact: true }).fill(exampleInvoice.company.phone);
      await page.getByLabel("Client name", { exact: true }).fill(exampleInvoice.client.name);
      await page.getByLabel("Client tax ID").fill("SAMPLE-CLIENT-ID");
      await page.getByRole("button", { name: "Save company", exact: true }).click();
      await expect(page.getByText("Company details saved.")).toBeVisible();
      await page.getByRole("button", { name: "Save client", exact: true }).click();
      await expect(page.getByText("Client details saved.")).toBeVisible();
      const savedClient = await page.getByLabel("Saved client").inputValue();
      await page.getByLabel("Client tax ID").fill("UPDATED-CLIENT-ID");
      await page.getByRole("button", { name: "Update saved client" }).click();
      await expect(page.getByText("Client details saved.")).toBeVisible();
      expect((await page.request.get(contactsUrl)).headers()["cache-control"]).toContain("no-store");
      expect((await page.request.put(contactsUrl, { data: { id: savedClient, kind: "client", details: exampleInvoice.client } })).status()).toBe(403);
      await page.reload();
      await page.getByRole("button", { name: "Use saved company" }).click();
      await page.getByLabel("Saved client").selectOption(savedClient);
      await expect(page.getByLabel("Company name", { exact: true })).toHaveValue(exampleInvoice.company.name);
      await expect(page.getByLabel("Phone", { exact: true })).toHaveValue(exampleInvoice.company.phone);
      await expect(page.getByLabel("Client tax ID")).toHaveValue("UPDATED-CLIENT-ID");
      await page.locator(".freelancer-contacts").screenshot({ path: testInfo.outputPath(`freelancer-contacts-${testInfo.project.name}.png`), scale: "css" });
      await page.getByLabel("Invoice number").fill(exampleInvoice.number);
      await page.getByLabel("Due date").fill(invoiceDay(7));
      await page.getByLabel("Description", { exact: true }).fill(exampleInvoice.lines[0].description);
      await page.getByLabel("Quantity", { exact: true }).fill("2");
      await page.getByLabel("Unit price").fill("150.00");
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("USD 300.00");

      await page.getByText("Calculate GST, VAT or sales tax", { exact: true }).click();
      await page.getByLabel("Tax country").selectOption("IN");
      await expect(page.getByLabel("Tax label")).toHaveValue("GST");
      await expect(page.getByLabel("Rate (%)")).toHaveValue("");
      await page.getByLabel("Tax country").selectOption("GB");
      await expect(page.getByLabel("Rate (%)")).toHaveValue("20");
      const countryField = await page.getByLabel("Tax country").boundingBox();
      const labelField = await page.getByLabel("Tax label").boundingBox();
      if (isMobile) expect(countryField.width).toBeCloseTo(labelField.width, 0);
      else expect(countryField.x + countryField.width).toBeLessThan(labelField.x);
      await page.getByLabel("Rate (%)").fill("101");
      await page.getByRole("button", { name: "Apply to current lines" }).click();
      await expect(page.locator(".freelancer-tax").getByRole("alert")).toContainText("Enter a rate from 0 to 100");
      await page.getByLabel("Rate (%)").fill("20");
      await page.getByRole("button", { name: "Apply to current lines" }).click();
      await expect(page.getByRole("button", { name: "Tax for line 1: VAT (20%)" })).toBeVisible();
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("USD 60.00");
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("USD 360.00");
      await page.getByLabel("Tax country").selectOption("IN");
      const lineTax = page.getByRole("button", { name: /^Tax for line 1:/ });
      if (isMobile) await lineTax.tap();
      else await lineTax.press("Enter");
      await expect(page.getByRole("searchbox", { name: "Search tax rates" })).toBeFocused();
      await expect(page.getByRole("searchbox", { name: "Search tax rates" })).toBeInViewport({ ratio: 1 });
      const taxMenu = page.getByRole("dialog", { name: "Choose tax for line 1" });
      await expect(taxMenu.getByRole("button", { name: "Custom rate" })).toBeInViewport({ ratio: 1 });
      const taxScreenshot = testInfo.outputPath(`freelancer-line-tax-${testInfo.project.name}.png`);
      if (isMobile) await page.screenshot({ path: taxScreenshot, scale: "css" });
      else await taxMenu.screenshot({ path: taxScreenshot, scale: "css" });
      await page.getByRole("searchbox", { name: "Search tax rates" }).fill("IGST");
      await expect(taxMenu.getByRole("button", { name: "IGST (18%)" })).toBeVisible();
      await expect(taxMenu.getByRole("button", { name: "CGST + SGST (18%)" })).toHaveCount(0);
      await taxMenu.getByRole("button", { name: "IGST (18%)" }).click();
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("USD 54.00");
      await lineTax.click();
      await taxMenu.getByRole("button", { name: "Custom rate" }).click();
      await taxMenu.getByLabel("Custom tax type").selectOption("CGST + SGST");
      await taxMenu.getByLabel("Custom rate (%)").fill("18");
      await taxMenu.getByRole("button", { name: "Apply rate" }).click();
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("CGSTUSD 27.00");
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("SGSTUSD 27.00");
      await page.getByText("Branding and authorization", { exact: true }).click();
      const logo = page.getByLabel("Company logo");
      await logo.setInputFiles({ name: "oversized.png", mimeType: "image/png", buffer: Buffer.alloc(240_001) });
      await expect(editorAlert).toContainText("Choose a PNG or JPEG image under 240 KB.");
      await logo.setInputFiles({ name: "invalid.png", mimeType: "image/png", buffer: Buffer.from("sample") });
      await expect(editorAlert).toContainText("The file does not match its image type.");
      await logo.setInputFiles({
        name: "mark.png", mimeType: "image/png",
        buffer: Buffer.from(tinyPng, "base64"),
      });

      await page.route(`**${previewUrl}`, (route) => route.fulfill({ status: 503, json: { error: { code: "RENDER_UNAVAILABLE" } } }), { times: 1 });
      const previewRequest = page.waitForRequest((request) => request.url().endsWith(previewUrl) && request.method() === "POST");
      await preview.click();
      const submitted = (await previewRequest).postDataJSON().invoice;
      expect(submitted).toMatchObject({ company: { email: "", address: "" }, client: { email: "", address: "" }, period: "", purchaseOrder: "", terms: "" });
      const overLimit = await page.request.post(previewUrl, {
        headers: { Origin: baseURL },
        data: { invoice: { ...submitted, notes: "a".repeat(1_080_001) } },
      });
      expect(overLimit.status()).toBe(413);
      expect((await overLimit.json()).error.code).toBe("BODY_TOO_LARGE");
      await expect(editorAlert).toContainText("The preview is temporarily unavailable");
      await expect(page.getByLabel("Invoice number")).toHaveValue(exampleInvoice.number);
      await preview.click();
      await expect(page.getByRole("img", { name: "Rendered invoice, page 1 of 1" })).toBeVisible({ timeout: 45_000 });
      await expect(page.getByRole("status").filter({ hasText: "Preview is up to date." })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: testInfo.outputPath(`freelancer-editor-${testInfo.project.name}.png`), scale: "css" });
      if (isMobile) {
        await page.getByRole("link", { name: "View preview" }).tap();
        await expect(page).toHaveURL(/#freelancer-preview$/);
        await page.getByRole("region", { name: "Invoice preview" }).screenshot({ path: testInfo.outputPath("freelancer-mobile-preview.png"), scale: "css" });
      }

      const noOrigin = await page.request.post(documentsUrl, { data: { invoice: submitted } });
      expect(noOrigin.status()).toBe(403);
      const prepare = page.getByRole("button", { name: "Prepare downloads" });
      await page.route(`**${documentsUrl}`, (route) => route.fulfill({ status: 503, json: { error: { code: "PUBLISH_UNAVAILABLE" } } }), { times: 1 });
      await prepare.click();
      await expect(editorAlert).toContainText("Downloads could not be prepared");
      await prepare.click();
      const downloads = page.getByRole("region", { name: "Invoice downloads" });
      await expect(downloads.getByRole("link", { name: "Download PDF" })).toBeVisible({ timeout: 50_000 });
      await downloads.screenshot({ path: testInfo.outputPath(`freelancer-downloads-${testInfo.project.name}.png`), scale: "css" });

      const links = {};
      const files = {};
      for (const [name, format] of [["Download PDF", "pdf"], ["Download LaTeX", "tex"], ["Source package", "zip"]]) {
        const link = downloads.getByRole("link", { name, exact: true });
        links[format] = await link.getAttribute("href");
        const ready = page.waitForEvent("download");
        await link.click();
        const artifact = await ready;
        expect(artifact.suggestedFilename()).toMatch(new RegExp(`\\.${format}$`));
        files[format] = testInfo.outputPath(artifact.suggestedFilename());
        await artifact.saveAs(files[format]);
      }
      const pdf = execFileSync("pdftotext", ["-layout", files.pdf, "-"], { encoding: "utf8", windowsHide: true });
      expect(pdf).toMatch(/CGST\s+27\.00/);
      expect(pdf).toMatch(/SGST\s+27\.00/);
      expect(pdf).toContain("354.00");
      expect(pdf).not.toMatch(/\bDraft\b/);
      const tex = readFileSync(files.tex, "utf8");
      expect(tex).toContain("CGST & 27.00");
      expect(tex).toContain("SGST & 27.00");
      const source = unzipSync(readFileSync(files.zip));
      expect(strFromU8(source["invoice.tex"])).toBe(tex);
      expect(strFromU8(source["README.txt"])).toContain("XeLaTeX");
      expect(source["logo.png"]).toBeDefined();
      const documentGet = await page.request.get(links.pdf);
      expect(documentGet.headers()["cache-control"]).toContain("no-store");
      expect(documentGet.headers()["cross-origin-resource-policy"]).toBe("same-origin");
      const replay = await page.request.post(documentsUrl, { headers: { Origin: baseURL }, data: { invoice: submitted } });
      expect(replay.status()).toBe(200);
      const published = await replay.json();
      expect(published.reused).toBe(true);
      expect(links.pdf).toBe(`${documentsUrl}/${published.id}?format=pdf`);

      const newer = await page.request.post(documentsUrl, {
        headers: { Origin: baseURL },
        data: { invoice: { ...submitted, invoiceDate: invoiceDay(-30), dueDate: invoiceDay(-7), client: { ...submitted.client, name: "Orchard Research" } } },
      });
      expect(newer.status()).toBe(200);
      const { id: overdueId } = await newer.json();
      expect(overdueId).not.toBe(published.id);
      const settled = await page.request.post(documentsUrl, {
        headers: { Origin: baseURL },
        data: { invoice: { ...submitted, number: "INV-SETTLED", paid: "354.00" } },
      });
      expect(settled.status()).toBe(200);
      const { id: settledId } = await settled.json();
      const overduePaymentUrl = `${documentsUrl}/${overdueId}/payment`;
      const originalPaymentUrl = `${documentsUrl}/${published.id}/payment`;
      const changePayment = (url, paid, expectedVersion) => page.request.put(url, {
        headers: { Origin: baseURL }, data: { paid, expectedVersion },
      });
      expect((await page.request.put(overduePaymentUrl, { data: { paid: true, expectedVersion: 0 } })).status()).toBe(403);
      expect((await changePayment(overduePaymentUrl, true, -1)).status()).toBe(400);
      const noBalance = await changePayment(`${documentsUrl}/${settledId}/payment`, false, 0);
      expect(noBalance.status()).toBe(409);
      expect((await noBalance.json()).error.code).toBe("INVOICE_HAS_NO_BALANCE");

      const strangerEmail = `freelancer-${randomUUID().slice(0, 12)}+clerk_test@example.com`;
      const newStranger = await clerkApi("users", { method: "POST", body: { email_address: [strangerEmail], skip_password_requirement: true } });
      expect(newStranger.ok).toBe(true);
      const stranger = await newStranger.json();
      const strangerContext = await browser.newContext({ baseURL });
      try {
        const strangerPage = await strangerContext.newPage();
        await setupClerkTestingToken({ page: strangerPage });
        await strangerPage.goto("/freelancer/sign-in");
        await clerk.signIn({ page: strangerPage, emailAddress: strangerEmail });
        await expect(strangerPage).toHaveURL(/\/freelancer\/create\/?$/);
        const strangerContacts = await strangerContext.request.get(contactsUrl);
        expect(await strangerContacts.json()).toEqual({ contacts: [] });
        await strangerPage.getByRole("link", { name: "Invoice history" }).click();
        await expect(strangerPage.getByRole("heading", { name: "No saved invoices yet" })).toBeVisible();
        await expect(strangerPage.getByText(exampleInvoice.number)).toHaveCount(0);
        const forbiddenPayment = await strangerContext.request.put(overduePaymentUrl, {
          headers: { Origin: baseURL }, data: { paid: true, expectedVersion: 0 },
        });
        expect(forbiddenPayment.status()).toBe(404);
        expect((await forbiddenPayment.json()).error.code).toBe("DOCUMENT_NOT_FOUND");
        const foreignReminder = await strangerContext.request.post(`${documentsUrl}/${overdueId}/reminder`, {
          headers: { Origin: baseURL }, data: { key: randomUUID() },
        });
        expect(foreignReminder.status()).toBe(404);
        for (const url of Object.values(links)) {
          const forbidden = await strangerContext.request.get(url);
          expect(forbidden.status()).toBe(404);
          expect((await forbidden.json()).error.code).toBe("DOCUMENT_NOT_FOUND");
        }
      } finally {
        await strangerContext.close();
        expect((await clerkApi(`users/${encodeURIComponent(stranger.id)}`, { method: "DELETE" })).ok).toBe(true);
      }
      await page.getByLabel("Quantity", { exact: true }).fill("3");
      await expect(page.getByRole("status").filter({ hasText: "Showing the last rendered preview." })).toBeVisible();
      await expect(downloads.getByRole("link", { name: "Download PDF" })).toHaveCount(0);

      await historyLink.click();
      const saved = page.getByRole("table", { name: "Invoice history results" });
      const rows = saved.getByRole("row").filter({ hasText: exampleInvoice.number });
      await expect(rows).toHaveCount(2);
      await expect(rows.first()).toContainText("Orchard Research");
      await expect(rows.last()).toContainText(exampleInvoice.client.name);
      const statusFilter = page.getByLabel("Payment status");
      const orchard = rows.filter({ hasText: "Orchard Research" });
      const original = rows.filter({ hasText: exampleInvoice.client.name });
      await expect(orchard.getByText("Overdue", { exact: true })).toBeVisible();
      await expect(original.getByText("Unpaid", { exact: true })).toBeVisible();
      const settledRow = saved.getByRole("row").filter({ hasText: "INV-SETTLED" });
      await expect(settledRow.getByText("Paid", { exact: true })).toBeVisible();
      await expect(settledRow.getByRole("button", { name: "Mark unpaid" })).toHaveCount(0);
      await page.screenshot({ path: testInfo.outputPath(`freelancer-payments-${testInfo.project.name}.png`), scale: "css", fullPage: isMobile });
      await statusFilter.selectOption("Unpaid");
      await expect(rows).toHaveCount(2);
      await expect(settledRow).toHaveCount(0);
      await statusFilter.selectOption("Overdue");
      await expect(rows).toHaveCount(1);
      await page.screenshot({ path: testInfo.outputPath(`freelancer-overdue-${testInfo.project.name}.png`), scale: "css", fullPage: isMobile });
      const markPaid = orchard.getByRole("button", { name: "Mark paid", exact: true });
      await page.route(`**${overduePaymentUrl}`, (route) => route.fulfill({ status: 503, json: { error: { code: "PAYMENT_UNAVAILABLE" } } }), { times: 1 });
      await markPaid.click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText("Payment status could not be updated");
      await expect(orchard.getByText("Overdue", { exact: true })).toBeVisible();
      if (isMobile) await markPaid.tap();
      else await markPaid.press("Enter");
      await expect(page.getByText("Invoice marked paid.", { exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "No matching invoices" })).toBeVisible();
      if (!isMobile) await expect(statusFilter).toBeFocused();
      await statusFilter.selectOption("Paid");
      await expect(orchard.getByText("Paid", { exact: true })).toBeVisible();
      await page.reload();
      await expect(orchard.getByText("Paid", { exact: true })).toBeVisible();
      const retry = await changePayment(overduePaymentUrl, true, 0);
      expect(await retry.json()).toEqual({ paid: true, version: 1, changed: false });
      const stale = await changePayment(overduePaymentUrl, false, 0);
      expect(stale.status()).toBe(409);
      expect((await stale.json()).error.code).toBe("PAYMENT_CHANGED");
      await orchard.getByRole("button", { name: "Mark unpaid" }).click();
      await expect(orchard.getByText("Overdue", { exact: true })).toBeVisible();
      const concurrent = await Promise.all([changePayment(originalPaymentUrl, true, 0), changePayment(originalPaymentUrl, true, 0)]);
      expect(concurrent.map((response) => response.status())).toEqual([200, 200]);
      const outcomes = await Promise.all(concurrent.map((response) => response.json()));
      expect(outcomes.map((result) => result.changed).sort()).toEqual([false, true]);
      expect(outcomes.every((result) => result.paid && result.version === 1)).toBe(true);
      await page.reload();
      await expect(original.getByText("Paid", { exact: true })).toBeVisible();
      await expect(orchard.getByText("Overdue", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const search = page.getByRole("searchbox", { name: "Search invoices" });
      await search.fill("  merIDIAN  ");
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText("USD 354.00");
      await search.fill("unknown-invoice");
      await expect(page.getByRole("heading", { name: "No matching invoices" })).toBeVisible();
      await page.getByRole("button", { name: "Clear search" }).click();
      await expect(search).toHaveValue("");
      await expect(search).toBeFocused();
      await search.fill(exampleInvoice.number);
      await expect(rows).toHaveCount(2);
      await page.screenshot({ path: testInfo.outputPath(`invoice-history-${testInfo.project.name}.png`), scale: "css" });
      const formats = original.getByRole("button", { name: `More formats for ${exampleInvoice.number}` });
      for (const [format, name] of [["pdf", "PDF"], ["tex", "Editable LaTeX"], ["zip", "Source package"]]) {
        if (format !== "pdf") {
          if (isMobile) await formats.tap();
          else await formats.press("Enter");
        }
        const link = format === "pdf" ? original.getByRole("link", { name }) : page.getByRole("menuitem", { name });
        await expect(link).toHaveAttribute("href", links[format]);
        const ready = page.waitForEvent("download");
        await link.click();
        const artifact = await ready;
        const path = testInfo.outputPath(`history-original.${format}`);
        await artifact.saveAs(path);
        expect(readFileSync(path).equals(readFileSync(files[format]))).toBe(true);
      }

      const retryHistory = page.getByRole("button", { name: "Try again" });
      const db = new pg.Client({ connectionString: getLocalSupabase().DB_URL, connectionTimeoutMillis: 3_000 });
      await db.connect();
      try {
        await db.query("begin; set local idle_in_transaction_session_timeout = '20s'; lock table invoice_workbench.freelancer_invoice_documents in access exclusive mode");
        await page.goto("/freelancer/history", { waitUntil: "commit" });
        await expect(page.getByRole("status", { name: "Loading invoice history" })).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`invoice-history-loading-${testInfo.project.name}.png`), scale: "css" });
        await expect(page.getByRole("main").getByRole("alert")).toContainText("Invoice history could not load", { timeout: 12_000 });
        await expect(retryHistory).toHaveCSS("background-color", "rgb(21, 84, 72)");
        await page.screenshot({ path: testInfo.outputPath(`invoice-history-error-${testInfo.project.name}.png`), scale: "css" });
      } finally {
        await db.query("rollback").finally(() => db.end());
      }
      if (isMobile) await retryHistory.tap();
      else await retryHistory.press("Enter");
      await expect(saved.getByRole("row").filter({ hasText: exampleInvoice.number })).toHaveCount(2);
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
      expect((await page.request.post(previewUrl, { headers: { Origin: baseURL }, data: { invoice: exampleInvoice } })).status()).toBe(401);
      expect((await page.request.get(links.pdf)).status()).toBe(401);
      expect((await changePayment(originalPaymentUrl, false, 1)).status()).toBe(401);
      await page.goto("/freelancer/history");
      await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
      await page.goto("/workspace");
      await expect(page).toHaveURL(/\/sign-in\/?$/);
    } finally {
      const deleted = await clerkApi(`users/${encodeURIComponent(id)}`, { method: "DELETE" });
      expect(deleted.ok, "Clerk test user cleanup").toBe(true);
    }
  });
});
