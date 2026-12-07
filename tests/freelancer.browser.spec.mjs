import { randomUUID } from "node:crypto";
import { clerk, clerkSetup, setupClerkTestingToken } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { exampleInvoice } from "./fixtures/invoice-data.mjs";

const secretKey = process.env.CLERK_SECRET_KEY;
const publishableKey = process.env.CLERK_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasDevClerk = process.env.CLERK_E2E === "1" && Boolean(secretKey?.startsWith("sk_test_") && publishableKey?.startsWith("pk_test_"));
test.use({ trace: "off" });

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
  await expect(page.getByRole("link", { name: "Sign in to an agency workspace" })).toHaveAttribute("href", "/sign-in");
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

  test("a new verified freelancer goes straight to the editor and previews an invoice", async ({ page, baseURL, isMobile }, testInfo) => {
    test.setTimeout(95_000);
    const previewUrl = "/api/freelancer/preview";
    const signedOut = await page.request.post(previewUrl, { headers: { Origin: baseURL }, data: { invoice: exampleInvoice } });
    expect(signedOut.status()).toBe(401);
    expect((await signedOut.json()).error.code).toBe("AUTH_REQUIRED");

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
      await page.getByLabel("Invoice number").fill(exampleInvoice.number);
      await page.getByLabel("Company name", { exact: true }).fill(exampleInvoice.company.name);
      await page.getByLabel("Client name", { exact: true }).fill(exampleInvoice.client.name);
      await page.getByLabel("Description", { exact: true }).fill(exampleInvoice.lines[0].description);
      await page.getByLabel("Quantity", { exact: true }).fill("2");
      await page.getByLabel("Unit price").fill("150.00");
      await expect(page.getByRole("region", { name: "Invoice totals" })).toContainText("USD 300.00");

      await page.route(`**${previewUrl}`, (route) => route.fulfill({ status: 503, json: { error: { code: "RENDER_UNAVAILABLE" } } }), { times: 1 });
      const previewRequest = page.waitForRequest((request) => request.url().endsWith(previewUrl) && request.method() === "POST");
      await preview.click();
      const submitted = (await previewRequest).postDataJSON().invoice;
      expect(submitted).toMatchObject({ company: { email: "", address: "" }, client: { email: "", address: "" }, period: "", purchaseOrder: "", terms: "" });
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

      await page.getByLabel("Quantity", { exact: true }).fill("3");
      await expect(page.getByRole("status").filter({ hasText: "Showing the last rendered preview." })).toBeVisible();
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(/\/freelancer\/sign-in\/?$/);
      expect((await page.request.post(previewUrl, { headers: { Origin: baseURL }, data: { invoice: exampleInvoice } })).status()).toBe(401);
      await page.goto("/workspace");
      await expect(page).toHaveURL(/\/sign-in\/?$/);
    } finally {
      const deleted = await clerkApi(`users/${encodeURIComponent(id)}`, { method: "DELETE" });
      expect(deleted.ok, "Clerk test user cleanup").toBe(true);
    }
  });
});
