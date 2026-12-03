import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { unzipSync, strFromU8 } from "fflate";
import pg from "pg";
import { getLocalSupabase } from "../scripts/local-supabase.mjs";
import { exampleInvoice, tinyPng } from "./fixtures/invoice-data.mjs";

const stack = getLocalSupabase();
const admin = createClient(stack.API_URL, stack.SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const require = createRequire(import.meta.url);
const { publishInvoiceDocument, readInvoiceDocument } = require("../src/modules/invoices/documents.ts");
const { evaluate } = require("../src/modules/invoices/domain.ts");
const { generateInvoice, invoiceGenerationSchema, previewInvoice } = require("../src/modules/invoices/generation.ts");
const { invoiceLatex } = require("../src/modules/invoices/latex.ts");

test.beforeAll(() => {
  process.env.INVOICE_RENDERER = "docker";
  process.env.INVOICE_DATABASE_URL = stack.DB_URL;
});

async function signIn(request, origin, email = `designer-${randomUUID().slice(0, 12)}@example.com`) {
  const account = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (account.error || !account.data.user) throw new Error("Could not create local designer test user.");
  const { user, properties } = account.data;
  expect((await request.post("/api/auth/verify", { headers: { Origin: origin }, data: { email, code: properties.email_otp } })).status()).toBe(200);
  return user.id;
}

test("agency owners can grant, revoke and restore billing access", async ({ page, browser, baseURL, isMobile }, testInfo) => {
  const email = `billing-${randomUUID().slice(0, 12)}@example.com`;
  const owner = await signIn(page.request, baseURL, `owner-${randomUUID().slice(0, 12)}@example.com`);
  const billing = await browser.newContext({ baseURL });
  const member = await signIn(billing.request, baseURL, email);
  const headers = { Origin: baseURL };
  try {
    const viewer = await billing.newPage();
    await viewer.goto("/workspace/members");
    await expect(viewer.getByRole("heading", { name: "Set up an agency first" })).toBeVisible();
    const { id } = await readJson(await page.request.post("/api/invoices/agencies", { headers, data: { name: "Northline Advisory" } }), 201);
    const endpoint = `/api/invoices/memberships?agency=${id}`;
    const catalog = `/api/invoices/catalog?agency=${id}`;
    const change = (data) => page.request.post(endpoint, { headers, data });
    expect((await billing.request.get(endpoint)).status()).toBe(404);
    await page.goto("/workspace");
    let releaseRoster;
    let simulateRosterFailure = true;
    const rosterGate = new Promise((resolve) => { releaseRoster = resolve; });
    await page.route((url) => `${url.pathname}${url.search}` === endpoint, async (route) => {
      if (!simulateRosterFailure) return route.continue();
      await rosterGate;
      await route.fulfill({ status: 503, json: { error: { code: "WORKSPACE_UNAVAILABLE" } } });
    });
    if (isMobile) await page.getByRole("link", { name: "Members", exact: true }).tap();
    else {
      await page.keyboard.press("Control+k");
      const command = page.getByRole("combobox", { name: "Search pages and sample invoices" });
      await command.fill("Members");
      await command.press("Enter");
    }
    await expect(page.getByRole("heading", { name: "Agency members" })).toBeVisible();
    try {
      await expect(page.getByRole("status", { name: "Loading roster" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Grant billing access" })).toBeDisabled();
    } finally { simulateRosterFailure = false; releaseRoster(); }
    await page.getByRole("button", { name: "Reload roster" }).click();
    const roster = page.getByRole("list", { name: "Agency access roster" });
    await expect(roster.getByRole("listitem")).toHaveCount(1);
    expect((await change({ action: "set_access", memberId: owner, active: false })).status()).toBe(403);
    expect((await page.request.post(endpoint, { headers: { Origin: "https://example.com" }, data: { action: "grant", email } })).status()).toBe(403);

    const input = page.getByLabel("Account email");
    const grant = page.getByRole("button", { name: "Grant billing access" });
    await input.fill("missing@example.com");
    await grant.click();
    await expect(page.getByRole("alert").filter({ hasText: "No eligible verified account" })).toBeVisible();
    await expect(input).toHaveValue("missing@example.com");
    await input.fill(email.toUpperCase());
    if (isMobile) await grant.tap();
    else await input.press("Enter");
    const row = roster.getByRole("listitem").filter({ hasText: email });
    await expect(row).toContainText("Billing member");
    await expect(row.getByText("Active", { exact: true })).toBeVisible();
    expect(await readJson(await change({ action: "grant", email }), 200)).toEqual({ changed: false });
    await expect(roster.getByRole("listitem")).toHaveCount(2);
    expect((await billing.request.get(catalog)).status()).toBe(200);
    expect((await billing.request.get(endpoint)).status()).toBe(403);
    expect((await billing.request.post(endpoint, { headers, data: { action: "set_access", memberId: member, active: false } })).status()).toBe(403);
    await viewer.reload();
    await expect(viewer.getByRole("heading", { name: "Owner access required" })).toBeVisible();
    await viewer.goto("/workspace/invoice-designer");
    await expect(viewer.getByRole("heading", { name: "Edit draft" })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`agency-members-${testInfo.project.name}.png`), scale: "css", fullPage: true });
    const trigger = row.getByRole("button", { name: "Revoke access" });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Revoke billing access?" });
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await dialog.screenshot({ path: testInfo.outputPath(`revoke-membership-${testInfo.project.name}.png`), scale: "css" });
    if (isMobile) await dialog.getByRole("button", { name: "Cancel" }).tap();
    else await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole("button", { name: "Revoke access" }).click();
    await expect(row.getByText("Revoked", { exact: true })).toBeVisible();
    expect((await billing.request.get(catalog)).status()).toBe(404);
    expect((await change({ action: "grant", email })).status()).toBe(409);
    await row.getByRole("button", { name: "Restore access" }).click();
    await expect(row.getByText("Active", { exact: true })).toBeVisible();
    expect((await billing.request.get(catalog)).status()).toBe(200);
  } finally {
    await billing.close();
    await cleanup(owner);
    await cleanup(member);
  }
});

async function cleanup(userId) {
  const db = new pg.Client({ connectionString: stack.DB_URL });
  await db.connect();
  try {
    await db.query("BEGIN");
    for (const table of ["events", "versions", "invoices", "templates", "client_rules", "directory_client_rules", "clients", "memberships"]) {
      await db.query(`DELETE FROM invoice_workbench.${table} WHERE agency_id IN (SELECT id FROM invoice_workbench.agencies WHERE owner_id = $1)`, [userId]);
    }
    await db.query("DELETE FROM invoice_workbench.agencies WHERE owner_id = $1", [userId]);
    await db.query("COMMIT");
  } finally { await db.end(); }
  await admin.auth.admin.deleteUser(userId);
}

async function readJson(response, expected) {
  const body = await response.json();
  expect(response.status(), body.error?.code).toBe(expected);
  return body;
}

function inspectPdf(bytes, path) {
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  writeFileSync(path, bytes);
  const info = execFileSync("pdfinfo", [path], { encoding: "utf8", windowsHide: true });
  const contents = execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", path, "-"], { encoding: "utf8", windowsHide: true });
  return { pages: Number(info.match(/^Pages:\s+(\d+)/m)?.[1]), contents };
}

test("finished invoice downloads require the owning account", async ({ browser, page, baseURL, isMobile }, testInfo) => {
  test.setTimeout(85_000);
  const outsider = await browser.newContext({ baseURL });
  const owner = { accountId: await signIn(page.request, baseURL) };
  let otherId;
  const formatUrl = (id, format) => `/api/invoice-documents/${id}?format=${format}`;

  try {
    const finishedSchema = invoiceGenerationSchema("finished");
    const input = { ...exampleInvoice, assets: { logo: tinyPng } };
    if (!isMobile) {
      const invalid = finishedSchema.parse({ ...input, assets: { logo: "aW52YWxpZA==" } });
      await expect(publishInvoiceDocument(owner, invalid)).rejects.toHaveProperty("code", "INVALID_IMAGE");
      const db = new pg.Client({ connectionString: stack.DB_URL });
      await db.connect();
      try {
        const { rowCount } = await db.query("select id from invoice_workbench.invoice_documents where account_id=$1", [owner.accountId]);
        expect(rowCount).toBe(0);
      } finally { await db.end(); }
    }

    const snapshot = finishedSchema.parse(input);
    const published = await Promise.all([publishInvoiceDocument(owner, snapshot), publishInvoiceDocument(owner, snapshot)]);
    const [{ id }] = published;
    expect(published.map((result) => result.id)).toEqual([id, id]);
    expect(published.map((result) => result.reused).sort()).toEqual([false, true]);
    expect(await publishInvoiceDocument(owner, snapshot)).toEqual({ id, reused: true });

    const pdfUrl = formatUrl(id, "pdf");
    const unauthorized = await outsider.request.get(pdfUrl);
    expect((await readJson(unauthorized, 401)).error.code).toBe("AUTH_REQUIRED");
    expect(unauthorized.headers()["cache-control"]).toBe("private, no-store");
    otherId = await signIn(outsider.request, baseURL);
    const missing = await outsider.request.get(formatUrl(randomUUID(), "pdf"));
    expect((await readJson(missing, 404)).error.code).toBe("DOCUMENT_NOT_FOUND");
    const mediaTypes = { pdf: "application/pdf", tex: "text/plain; charset=utf-8", zip: "application/zip" };
    const artifacts = new Map();
    for (const [format, mediaType] of Object.entries(mediaTypes)) {
      const url = formatUrl(id, format);
      const other = await outsider.request.get(`${url}&accountId=${owner.accountId}`);
      const { error } = await readJson(other, 404);
      expect(error.code).toBe("DOCUMENT_NOT_FOUND");
      expect(other.headers()["x-request-id"]).toBe(error.requestId);
      expect(other.headers()["content-disposition"]).toBeUndefined();

      const owned = await page.request.get(url);
      expect(owned.status()).toBe(200);
      expect(owned.headers()).toMatchObject({
        "cache-control": "private, no-store",
        "content-disposition": `attachment; filename="invoice-${id}.${format}"`,
        "content-type": mediaType,
        "cross-origin-resource-policy": "same-origin",
        "x-content-type-options": "nosniff",
      });
      expect(owned.headers().location).toBeUndefined();
      const bytes = await owned.body();
      expect(bytes.equals(Buffer.from(await readInvoiceDocument(owner, id, format)))).toBe(true);
      artifacts.set(format, bytes);
    }
    expect((await outsider.request.head(pdfUrl)).status()).toBe(404);
    const snapshotResponse = await page.request.get(formatUrl(id, "snapshot"));
    expect((await readJson(snapshotResponse, 400)).error.code).toBe("INVALID_DOWNLOAD_FORMAT");
    const invalidId = await page.request.get(formatUrl("unknown", "pdf"));
    expect((await readJson(invalidId, 400)).error.code).toBe("INVALID_DOCUMENT_ID");

    const zipped = unzipSync(artifacts.get("zip"));
    expect(Object.keys(zipped).sort()).toEqual(["README.txt", "invoice.tex", "logo.png"]);
    expect(Buffer.from(zipped["invoice.tex"]).equals(artifacts.get("tex"))).toBe(true);
    expect(strFromU8(zipped["invoice.tex"])).toContain("{logo.png}");

    await page.goto("/workspace/account");
    await page.evaluate((url) => {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = "Download test invoice";
      document.querySelector("main").prepend(link);
    }, pdfUrl);
    const attachment = page.waitForEvent("download");
    const link = page.getByRole("link", { name: "Download test invoice" });
    if (isMobile) await link.tap();
    else await link.press("Enter");
    const downloaded = await attachment;
    expect(downloaded.suggestedFilename()).toBe(`invoice-${id}.pdf`);
    const file = testInfo.outputPath("private-invoice.pdf");
    await downloaded.saveAs(file);
    expect(readFileSync(file).equals(artifacts.get("pdf"))).toBe(true);

    expect((await page.request.post("/api/auth/sign-out", { headers: { Origin: baseURL }, data: {} })).status()).toBe(200);
    expect((await readJson(await page.request.get(pdfUrl), 401)).error.code).toBe("AUTH_REQUIRED");
  } finally {
    await outsider.close();
    if (otherId) await cleanup(otherId);
    await cleanup(owner.accountId);
  }
});

test("the shared engine renders finished invoices and preserves the legacy draft templates", async ({ isMobile }, testInfo) => {
  test.skip(isMobile, "Exercises the shared engine once.");
  test.setTimeout(100_000);
  const draftSchema = invoiceGenerationSchema("agency-draft");
  const finishedSchema = invoiceGenerationSchema("finished");
  expect(finishedSchema.safeParse({ ...exampleInvoice, dueDate: "2026-01-01" }).success).toBe(false);
  expect(draftSchema.safeParse({ ...exampleInvoice, presentation: "finished" }).success).toBe(false);

  // SHA-256 of the same synthetic invoice rendered to TeX before FEATURE-012.
  const legacyTex = {
    ledger: "4e6d68f6f85464e9efd7f6678cce5a4196fedab15f1cfd866a8163973e724248",
    letterhead: "0c9671d6f6f4eda16f2a95ba08a6405df9226d471d20e2dd180817f39c25df16",
    statement: "f37fa4bd6e8101fc84648684ce6f34b02f7d45b5d816f53d1170b4166eca4678",
    compact: "502758c54cf73ad370e98f34a9a6eb6fcfb7bdb9eb9312b337cd8eada4c04919",
    classic: "fa5bfe568896b374d3f70fc2bdb04fe36254e944a902788bdc64aaf9fc0ca50a",
  };

  for (const [layout, digest] of Object.entries(legacyTex)) {
    const input = structuredClone(exampleInvoice);
    input.settings.layout = layout;
    input.assets = { logo: tinyPng, signature: tinyPng, stamp: tinyPng };
    const draft = draftSchema.parse(input);
    const finished = finishedSchema.parse(input);
    const tex = invoiceLatex(draft.invoice, draft.totals, draft.presentation);
    expect(createHash("sha256").update(tex).digest("hex")).toBe(digest);
    expect(draft.rendererRevision).toBe(["ledger", "letterhead"].includes(layout) ? "xelatex-2" : "xelatex-3");
    expect(finished.rendererRevision).toBe("xelatex-4");
    expect(finished.totals).toEqual(draft.totals);

    input.lines[0].quantity = "1";
    delete input.assets.logo;
    expect(finished.invoice.lines[0].quantity).toBe("12.5");
    expect(finished.invoice.assets.logo).toBe(tinyPng);
    expect(Object.isFrozen(finished.invoice.lines[0])).toBe(true);
    expect(Object.isFrozen(finished.invoice.assets)).toBe(true);
    expect(Object.isFrozen(finished.totals.lines)).toBe(true);

    const artifacts = await generateInvoice(finished);
    const pdf = inspectPdf(artifacts.pdf, testInfo.outputPath(`finished-${layout}.pdf`));
    expect(pdf.contents).toContain(exampleInvoice.number);
    expect(pdf.contents).toContain("1,853.20");
    expect(pdf.contents).not.toMatch(/\bdraft\b/i);
    expect(artifacts.tex).not.toMatch(/\bdraft\b/i);
    const packageFiles = unzipSync(artifacts.zip);
    expect(Object.keys(packageFiles).sort()).toEqual(["README.txt", "invoice.tex", "logo.png", "signature.png", "stamp.png"]);
    expect(strFromU8(packageFiles["invoice.tex"])).toBe(artifacts.tex);
    expect(strFromU8(packageFiles["README.txt"])).toMatch(/XeLaTeX[\s\S]*invoice\.tex as the main document/);
    for (const name of ["logo.png", "signature.png", "stamp.png"]) {
      expect(artifacts.tex).toContain(`{${name}}`);
      expect(Buffer.from(packageFiles[name].subarray(0, 8)).toString("hex")).toBe("89504e470d0a1a0a");
    }
    if (layout === "ledger") {
      const preview = await previewInvoice(finished);
      expect(preview.pages).toBe(pdf.pages);
      expect(preview.images).toHaveLength(pdf.pages);
    }
  }
});

test("a stored legacy draft keeps its PDF, TeX and ZIP and is reused on save", async ({ page, baseURL, isMobile }) => {
  test.skip(isMobile, "Exercises the shared server endpoints once.");
  test.setTimeout(65_000);
  const actor = await signIn(page.request, baseURL);
  const headers = { Origin: baseURL };
  try {
    const { id: agency } = await readJson(await page.request.post("/api/invoices/agencies", { headers, data: { name: "Legacy Draft QA" } }), 201);
    const draft = invoiceGenerationSchema("agency-draft").parse(exampleInvoice);
    const { pdf, tex, zip, pages } = await generateInvoice(draft);
    const snapshot = { invoice: draft.invoice, findings: evaluate(draft.invoice, null), totals: draft.totals, pages };
    const db = new pg.Client({ connectionString: stack.DB_URL });
    await db.connect();
    let id;
    try {
      // Content hash captured with the previous draft service for this fixture.
      const legacyHash = "f67260a2db595907d768ce4bed1dab7298fc3e4bf42c9a63bc3fb3ae55067f9b";
      const stored = await db.query(`with invoice as (
        insert into invoice_workbench.invoices (agency_id, number) values ($1, $2) returning id
      ) insert into invoice_workbench.versions
        (agency_id, invoice_id, actor_id, version, content_hash, renderer_revision, snapshot, pdf, tex, source_zip)
        select $1, id, $3, 1, $4, 'xelatex-2', $5, $6, $7, $8 from invoice returning id`,
      [agency, exampleInvoice.number, actor, legacyHash, snapshot, pdf, tex, zip]);
      id = stored.rows[0].id;
    } finally { await db.end(); }

    await page.goto("/workspace/invoice-designer");
    const history = page.getByRole("region", { name: "Version history" });
    await expect(history.getByText(`${exampleInvoice.number} · Version 1`, { exact: true })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await history.getByRole("button", { name: "Open in editor" }).click();
    await expect(page.getByLabel("Invoice number")).toHaveValue(exampleInvoice.number);
    const replay = page.waitForResponse((response) => response.url().includes(`/api/invoices/generate?agency=${agency}`));
    await page.getByRole("button", { name: "Save draft and generate PDF" }).click();
    expect(await readJson(await replay, 200)).toEqual({ id, version: 1, reused: true });
    for (const [format, expected] of Object.entries({ pdf, tex: Buffer.from(tex), zip })) {
      const artifact = await page.request.get(`/api/invoices/version/${id}?agency=${agency}&format=${format}`);
      expect(artifact.status()).toBe(200);
      expect((await artifact.body()).equals(expected)).toBe(true);
    }
  } finally { await cleanup(actor); }
});

test("directory billing rules survive a client rename and preserve prior invoice versions", async ({ page, browser, baseURL, isMobile }, testInfo) => {
  test.setTimeout(100_000);
  page.setDefaultTimeout(15_000);
  const owner = await signIn(page.request, baseURL);
  const billing = await browser.newContext({ baseURL });
  const email = `rules-billing-${randomUUID().slice(0, 12)}@example.com`;
  const member = await signIn(billing.request, baseURL, email);
  const headers = { Origin: baseURL };
  try {
    const agency = (await readJson(await page.request.post("/api/invoices/agencies", { headers, data: { name: "Northline Advisory" } }), 201)).id;
    const url = (operation, id = agency) => `/api/invoices/${operation}?agency=${id}`;
    const post = (operation, data) => page.request.post(url(operation), { headers, data });
    const artifact = (id, format) => `${url(`version/${id}`)}&format=${format}`;
    const requirements = { poRequired: true, compareHours: false, documents: ["Signed work order"] };
    await readJson(await post("rule", { client: exampleInvoice.client.name, requirements }), 200);
    const legacy = await readJson(await post("generate", { invoice: exampleInvoice }), 201);
    const legacyBytes = await (await page.request.get(artifact(legacy.id, "pdf"))).body();
    const previous = await readJson(await page.request.get(artifact(legacy.id, "snapshot")), 200);
    expect(previous.findings.map(({ code }) => code)).toContain("PO_REQUIRED");
    expect(previous.invoice.clientId).toBeUndefined();

    const client = await readJson(await post("clients", { action: "create", details: exampleInvoice.client }), 201);
    await page.goto("/workspace/invoice-designer");
    const history = page.getByRole("region", { name: "Version history" });
    const open = async (version) => {
      page.once("dialog", (dialog) => dialog.accept());
      await history.getByRole("listitem").filter({ hasText: `Version ${version}` }).getByRole("button", { name: "Open in editor" }).click();
      await expect(page.getByText(`Version ${version} opened for editing.`, { exact: false })).toBeVisible();
    };
    await open(1);
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByLabel("Copy saved client").selectOption({ label: client.name });
    const rules = page.locator("details").filter({ has: page.getByText("Client rules and evidence", { exact: true }) });
    const summary = rules.locator("summary");
    if (isMobile) await summary.tap();
    else { await summary.focus(); await summary.press("Enter"); }
    await expect(rules.getByText("No directory rules saved.", { exact: false })).toBeVisible();
    await rules.getByLabel("Copy name-based rules").selectOption("meridian design");
    await expect(rules.getByLabel("Purchase order required")).toBeChecked();
    await expect(rules.getByLabel("Required documents, one per line")).toHaveValue("Signed work order");
    await rules.getByRole("button", { name: "Save client rules" }).click();
    await expect(rules.getByText("Rule revision 1.", { exact: false })).toBeVisible();
    await expect(page.getByRole("region", { name: "Compliance review" }).getByText("Blocker", { exact: true })).toHaveCount(2, { timeout: 25_000 });
    const save = page.getByRole("button", { name: "Save draft and generate PDF" });
    await save.click();
    await expect(page.getByText("Draft version 2 saved.", { exact: false })).toBeVisible({ timeout: 25_000 });
    const linkedCatalog = await readJson(await page.request.get(url("catalog")), 200);
    const linkedId = linkedCatalog.history.find(({ version }) => version === 2).id;
    const linked = await readJson(await page.request.get(artifact(linkedId, "snapshot")), 200);
    expect(linked.invoice.clientId).toBe(client.id);
    expect(linked.findings).toEqual(previous.findings);

    const renamed = await readJson(await post("clients", { action: "update", id: client.id, revision: client.revision,
      details: { ...exampleInvoice.client, name: "Meridian Studio" },
    }), 200);
    await page.reload();
    await open(2);
    await expect(page.getByLabel("Client name", { exact: true })).toHaveValue("Meridian Design");
    await summary.click();
    await expect(rules.getByText(/Directory client.*Meridian Studio.*Rule revision 1/)).toBeVisible();
    await expect(rules.getByLabel("Purchase order required")).toBeChecked();
    const screenshot = { path: testInfo.outputPath(`client-rules-${testInfo.project.name}.png`), scale: "css" };
    if (isMobile) {
      await summary.evaluate((element) => {
        const form = element.closest("form");
        form.scrollIntoView({ block: "start" });
        form.scrollTop += element.getBoundingClientRect().top - form.getBoundingClientRect().top;
      });
      await page.screenshot(screenshot);
    } else await rules.screenshot(screenshot);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    const newer = { ...requirements, poRequired: false };
    const edit = { clientId: client.id, expectedVersion: 1, requirements: newer };
    expect(await readJson(await post("rule", edit), 200)).toEqual({ version: 2 });
    expect(await readJson(await post("rule", edit), 200)).toEqual({ version: 2 });
    expect((await readJson(await post("rule", { ...edit, requirements }), 409)).error.code).toBe("RULE_CHANGED");
    const documents = rules.getByLabel("Required documents, one per line");
    await documents.fill("Unsubmitted change");
    await rules.getByRole("button", { name: "Save client rules" }).click();
    await expect(rules.getByRole("button", { name: "Load latest rules" })).toBeVisible();
    await expect(documents).toHaveValue("Unsubmitted change");
    await rules.getByRole("button", { name: "Load latest rules" }).click();
    await expect(rules.getByText("Rule revision 2.", { exact: false })).toBeVisible();
    await expect(documents).toHaveValue("Signed work order");
    const archived = await readJson(await post("clients", { action: "set_archived", id: client.id, revision: renamed.revision, archived: true }), 200);
    expect(archived.archived).toBe(true);
    expect((await readJson(await post("rule", { ...edit, requirements }), 409)).error.code).toBe("CLIENT_ARCHIVED");
    const corrected = { ...linked.invoice, client: { ...linked.invoice.client, name: "Meridian Studio" } };
    const updated = await readJson(await post("generate", { invoice: corrected }), 201);
    const current = await readJson(await page.request.get(artifact(updated.id, "snapshot")), 200);
    expect(current.findings.map(({ code }) => code)).toEqual(["DOCUMENT_MISSING"]);
    expect((await readJson(await post("generate", { invoice: exampleInvoice }), 200)).id).toBe(legacy.id);
    expect(await readJson(await page.request.get(artifact(legacy.id, "snapshot")), 200)).toEqual(previous);
    expect(await readJson(await page.request.get(artifact(linkedId, "snapshot")), 200)).toEqual(linked);
    expect((await (await page.request.get(artifact(legacy.id, "pdf"))).body()).equals(legacyBytes)).toBe(true);

    await readJson(await post("memberships", { action: "grant", email }), 200);
    expect((await billing.request.post(url("rule"), { headers, data: edit })).status()).toBe(403);
    const memberPreview = await readJson(await billing.request.post(url("preview"), { headers, data: { invoice: corrected } }), 200);
    expect(memberPreview.findings).toEqual(current.findings);
    const otherAgency = (await readJson(await billing.request.post("/api/invoices/agencies", { headers, data: { name: "Separate Agency" } }), 201)).id;
    expect((await billing.request.post(url("preview", otherAgency), { headers, data: { invoice: corrected } })).status()).toBe(404);
    expect((await billing.request.post(url("rule", otherAgency), { headers, data: edit })).status()).toBe(404);
  } finally {
    await billing.close();
    await cleanup(owner);
    await cleanup(member);
  }
});

test("clients stay agency-scoped and billing details can be copied into a draft", async ({ page, browser, baseURL, isMobile }, testInfo) => {
  test.setTimeout(85_000);
  page.setDefaultTimeout(12_000);
  const email = `client-billing-${randomUUID().slice(0, 12)}@example.com`;
  const owner = await signIn(page.request, baseURL);
  const billing = await browser.newContext({ baseURL });
  const member = await signIn(billing.request, baseURL, email);
  const headers = { Origin: baseURL };
  const client = { name: "Meridian Design", address: "45 River Road\nProvidence, RI 02903", email: "billing@meridian.example.com", taxId: "TIN-2049" };
  try {
    const { id } = await readJson(await page.request.post("/api/invoices/agencies", { headers, data: { name: "Northline Advisory" } }), 201);
    const endpoint = `/api/invoices/clients?agency=${id}`;
    const change = (data) => page.request.post(endpoint, { headers, data });
    const list = async () => readJson(await page.request.get(endpoint), 200);
    expect((await billing.request.get(endpoint)).status()).toBe(404);
    await readJson(await page.request.post(`/api/invoices/memberships?agency=${id}`, { headers, data: { action: "grant", email } }), 200);

    let release;
    let simulateFailure = true;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route((url) => `${url.pathname}${url.search}` === endpoint, async (route) => {
      if (!simulateFailure) return route.continue();
      await gate;
      await route.fulfill({ status: 503, json: { error: { code: "WORKSPACE_UNAVAILABLE" } } });
    });
    await page.goto("/workspace");
    try {
      if (isMobile) await page.getByRole("link", { name: "Clients", exact: true }).tap();
      else {
        await page.keyboard.press("Control+k");
        const command = page.getByRole("combobox", { name: "Search pages and sample invoices" });
        await command.fill("Clients");
        await command.press("Enter");
      }
      await expect(page.getByRole("heading", { name: "Clients", exact: true })).toBeVisible();
      await expect(page.getByRole("status", { name: "Loading client directory" })).toBeVisible();
    } finally { simulateFailure = false; release(); }
    await page.getByRole("button", { name: "Retry directory" }).click();
    await expect(page.getByText("No client records yet.")).toBeVisible();

    const add = page.getByRole("button", { name: "Add client" });
    await add.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Client name")).toBeFocused();
    await dialog.getByRole("button", { name: "Save client" }).click();
    await expect(dialog.getByLabel("Client name")).toHaveAttribute("aria-invalid", "true");
    await dialog.getByLabel("Client name").fill(client.name);
    await dialog.getByLabel("Billing address").fill(client.address);
    await dialog.getByLabel("Billing email").fill(client.email);
    await dialog.getByLabel("Tax registration number").fill(client.taxId);
    await dialog.getByRole("button", { name: "Save client" }).click();
    await expect(page.getByText("Client added.")).toBeVisible();
    const [created] = await list();
    const search = page.getByRole("textbox", { name: "Search clients" });
    await search.fill("not listed");
    await expect(page.getByText("No clients match your search or status filter.")).toBeVisible();
    await search.fill("tin-2049");
    await expect(page.getByRole("rowheader", { name: client.name })).toBeVisible();
    await search.fill("");

    await add.click();
    await dialog.getByLabel("Client name").fill(client.name.toUpperCase());
    await dialog.getByRole("button", { name: "Save client" }).click();
    await expect(dialog.getByRole("alert")).toContainText("A client with this name already exists.");
    await expect(dialog.getByLabel("Client name")).toHaveValue(client.name.toUpperCase());
    if (isMobile) await dialog.getByRole("button", { name: "Cancel" }).tap();
    else await page.keyboard.press("Escape");
    await expect(add).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`clients-${testInfo.project.name}.png`), scale: "css", fullPage: true });

    const viewer = await billing.newPage();
    await viewer.goto("/workspace/clients");
    await expect(viewer.getByRole("rowheader", { name: client.name })).toBeVisible();
    await expect(viewer.getByRole("button", { name: "Add client" })).toHaveCount(0);
    await viewer.getByRole("button", { name: `View ${client.name}` }).click();
    await expect(viewer.getByRole("dialog").getByLabel("Billing email")).toHaveAttribute("readonly", "");
    expect((await billing.request.post(endpoint, { headers, data: { action: "create", details: client } })).status()).toBe(403);
    await viewer.goto("/workspace/invoice-designer");
    await viewer.getByLabel("Copy saved client").selectOption({ label: client.name });
    await expect(viewer.getByLabel("Client name")).toHaveValue(client.name);
    await expect(viewer.getByLabel("Billing address")).toHaveValue(client.address);
    await expect(viewer.getByLabel("Client email")).toHaveValue(client.email);
    await expect(viewer.getByLabel("Client tax ID")).toHaveValue(client.taxId);
    const draft = await readJson(await billing.request.post(`/api/invoices/generate?agency=${id}`, { headers, data: { invoice: { ...exampleInvoice, client } } }), 201);

    await page.getByRole("button", { name: `Edit ${client.name}` }).click();
    await dialog.screenshot({ path: testInfo.outputPath(`edit-client-${testInfo.project.name}.png`), scale: "css" });
    const name = "Meridian Studio";
    await dialog.getByLabel("Client name").fill(name);
    await dialog.getByRole("button", { name: "Save client" }).click();
    await expect(page.getByRole("rowheader", { name })).toBeVisible();
    const update = await change({ action: "update", id: created.id, revision: created.revision, details: client });
    expect((await readJson(update, 409)).error.code).toBe("CLIENT_CHANGED");
    const snapshot = await readJson(await billing.request.get(`/api/invoices/version/${draft.id}?agency=${id}&format=snapshot`), 200);
    expect(snapshot.invoice.client).toEqual(client);

    await page.getByRole("button", { name: `Edit ${name}` }).click();
    await dialog.getByRole("button", { name: "Archive client" }).click();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog.getByRole("heading", { name: "Edit client" })).toBeVisible();
    await dialog.getByRole("button", { name: "Archive client" }).click();
    await dialog.getByRole("button", { name: "Confirm archive" }).click();
    await expect(page.getByText("Client archived.")).toBeVisible();
    await expect(page.getByRole("rowheader", { name })).toHaveCount(0);
    const alternative = await readJson(await change({ action: "create", details: { ...client, name: "Beacon Media" } }), 201);
    await viewer.reload();
    const picker = viewer.getByLabel("Copy saved client");
    await expect(picker.locator("option").filter({ hasText: alternative.name })).toHaveCount(1);
    await expect(picker.locator("option").filter({ hasText: name })).toHaveCount(0);
    await page.getByLabel("Status", { exact: true }).selectOption("archived");
    await page.getByRole("button", { name: `View ${name}` }).click();
    await dialog.getByRole("button", { name: "Restore client" }).click();
    await expect(page.getByText("Client restored.")).toBeVisible();
    expect(await list()).toEqual([alternative, { ...created, name, revision: 4 }]);
    await viewer.reload();
    await expect(picker.locator("option").filter({ hasText: name })).toHaveCount(1);
    const { id: other } = await readJson(await billing.request.post("/api/invoices/agencies", { headers, data: { name: "Separate Agency" } }), 201);
    expect(await readJson(await billing.request.get(`/api/invoices/clients?agency=${other}`), 200)).toEqual([]);
    const foreign = await billing.request.post(`/api/invoices/clients?agency=${other}`, { headers,
      data: { action: "set_archived", id: created.id, revision: 4, archived: true },
    });
    expect((await readJson(foreign, 404)).error.code).toBe("CLIENT_NOT_FOUND");
    const db = new pg.Client({ connectionString: stack.DB_URL });
    await db.connect();
    try {
      const { rows } = await db.query("select action, actor_id from invoice_workbench.events where agency_id=$1 and subject=$2 order by action", [id, created.id]);
      expect(rows).toEqual(["archived", "created", "restored", "updated"].map((action) => ({ action: `client.${action}`, actor_id: owner })));
    } finally { await db.end(); }
  } finally {
    await billing.close();
    await cleanup(owner);
    await cleanup(member);
  }
});

test("the editor renders, validates and downloads an agency draft", async ({ page, baseURL, isMobile }, testInfo) => {
  test.setTimeout(115_000);
  const userId = await signIn(page.request, baseURL);
  try {
    await page.goto("/workspace/invoice-designer");
    await expect(page.getByRole("heading", { name: "Set up your agency" })).toBeVisible();
    await page.getByLabel("Agency name").fill("Northline Advisory");
    await page.getByRole("button", { name: "Create agency" }).click();
    await expect(page.getByText("Saved drafts and downloads will appear here.")).toBeVisible();
    await expect(page.getByText("Compile in Overleaf.", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Add an invoice number, company, client and line item to preview the PDF.")).toBeVisible();
    await page.route(/\/api\/invoices\/preview\?agency=/, (route) => route.fulfill({ status: 503, json: { error: { code: "RENDER_UNAVAILABLE" } } }), { times: 1 });

    const company = page.getByLabel("Company name", { exact: true });
    const save = page.getByRole("button", { name: "Save draft and generate PDF" });
    await company.fill(exampleInvoice.company.name);
    await save.click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Complete the required invoice fields");
    await expect(company).toHaveValue(exampleInvoice.company.name);
    await page.getByLabel("Invoice number").fill(exampleInvoice.number);
    await page.getByLabel("Business address").fill(exampleInvoice.company.address);
    await page.getByLabel("Company email").fill(exampleInvoice.company.email);
    await page.getByLabel("Client name", { exact: true }).fill(exampleInvoice.client.name);
    await page.getByLabel("Billing address").fill(exampleInvoice.client.address);
    await page.locator('input[type="date"]').first().fill(exampleInvoice.invoiceDate);
    await page.locator('input[type="date"]').last().fill(exampleInvoice.dueDate);
    await page.getByLabel("Billing period").fill(exampleInvoice.period);
    await page.getByLabel("Payment terms").fill(exampleInvoice.terms);
    await page.getByLabel("Description", { exact: true }).fill(exampleInvoice.lines[0].description);
    await page.getByLabel("Quantity", { exact: true }).fill(exampleInvoice.lines[0].quantity);
    await page.getByLabel("Unit", { exact: true }).fill("hours");
    await page.getByLabel("Unit price").fill("150.00");
    await page.getByLabel("Discount %").fill("5");
    await page.getByLabel("Tax %").fill("8.25");
    await page.getByLabel("Additional charges").fill("25.00");
    await page.getByLabel("Amount paid").fill("100.00");
    const preview = page.getByRole("region", { name: "Invoice preview" });
    await expect(preview.getByRole("alert")).toContainText("LaTeX renderer is unavailable");
    await expect(company).toHaveValue(exampleInvoice.company.name);
    await preview.getByRole("button", { name: "Retry preview" }).click();

    await page.getByText("Client rules and evidence", { exact: true }).click();
    await page.getByLabel("Purchase order required").check();
    await page.getByLabel("Compare billed and approved hours").check();
    await page.getByLabel("Required documents, one per line").fill("Signed statement of work");
    await page.getByLabel("Approved hours from timesheet").fill("11.5");
    await page.getByRole("button", { name: "Save client rules" }).click();
    await expect(page.getByText("Client requirements saved.")).toBeVisible();
    await expect(page.getByText("Showing the last valid preview.", { exact: false })).toHaveCount(0);
    const rendered = page.getByRole("img", { name: "Rendered invoice, page 1 of 1" });
    await expect(rendered).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole("region", { name: "Compliance review" }).getByText("Blocker", { exact: true })).toHaveCount(3, { timeout: 45_000 });
    await expect(page.getByRole("region", { name: "Financial summary" })).toContainText("USD 1,853.20");
    await page.getByLabel("Zoom").selectOption("125");
    await expect(rendered).toHaveCSS("width", /.+px/);
    await expect(rendered).toHaveAttribute("style", /125%/);
    await page.getByLabel("Zoom").selectOption("100");

    if (isMobile) {
      await page.getByRole("link", { name: "Preview", exact: true }).tap();
      await expect(page).toHaveURL(/#preview-title$/);
      await page.screenshot({ path: testInfo.outputPath("invoice-designer-mobile-preview.png"), scale: "css" });
    }
    await page.locator(".designer-form").evaluate((form) => { form.scrollTop = 0; });
    if (isMobile) await page.locator(".workspace-topbar").evaluate((bar) => bar.scrollIntoView({ block: "start" }));
    else await page.evaluate(() => window.scrollTo(0, 0));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`invoice-designer-${testInfo.project.name}.png`), scale: "css" });

    await save.click();
    await expect(page.getByText("Draft version 1 saved.", { exact: false })).toBeVisible({ timeout: 45_000 });
    const history = page.getByRole("region", { name: "Version history" });
    for (const name of ["LaTeX source", "Source package"]) {
      await expect(history.getByRole("link", { name, exact: true })).toHaveAccessibleDescription(/Source package.*logo, signature, and stamp.*XeLaTeX.*invoice\.tex.*Recompile/);
    }
    await history.screenshot({ path: testInfo.outputPath(`overleaf-help-${testInfo.project.name}.png`), scale: "css" });
    const downloaded = page.waitForEvent("download");
    await history.getByRole("link", { name: "PDF", exact: true }).click();
    const download = await downloaded;
    const path = testInfo.outputPath("invoice-editor-draft.pdf");
    await download.saveAs(path);
    const contents = execFileSync("pdftotext", ["-layout", path, "-"], { encoding: "utf8", windowsHide: true });
    expect(contents).toContain("Draft");
    expect(contents).toContain("1,853.20");
    await company.fill("Unsaved edit");
    page.once("dialog", (dialog) => dialog.accept());
    await history.getByRole("button", { name: "Open in editor" }).click();
    await expect(company).toHaveValue(exampleInvoice.company.name);

    const picker = page.getByLabel("Invoice layout");
    const selectLayout = async (layout) => {
      await expect(rendered).toBeVisible({ timeout: 45_000 });
      const previousImage = await rendered.getAttribute("src");
      await picker.selectOption(layout);
      await expect(rendered).not.toHaveAttribute("src", previousImage, { timeout: 45_000 });
      await expect(page.getByLabel("Invoice number")).toHaveValue(exampleInvoice.number);
    };
    for (const [index, layout] of ["statement", "compact", "classic"].entries()) {
      await selectLayout(layout);
      if (layout === "statement") {
        if (isMobile) await picker.scrollIntoViewIfNeeded();
        else {
          await page.locator(".designer-form").evaluate((form) => { form.scrollTop = 0; });
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        await page.screenshot({ path: testInfo.outputPath(`layout-picker-${testInfo.project.name}.png`), scale: "css" });
      }
      await preview.screenshot({ path: testInfo.outputPath(`${layout}-preview.png`), scale: "css" });
      const version = index + 2;
      await save.click();
      await expect(page.getByText(`Draft version ${version} saved.`, { exact: false })).toBeVisible({ timeout: 45_000 });
      const row = history.getByRole("listitem").filter({ hasText: `Version ${version}` });
      const url = await row.getByRole("link", { name: "PDF", exact: true }).getAttribute("href");
      const { pages, contents } = inspectPdf(await (await page.request.get(url)).body(), testInfo.outputPath(`${layout}-invoice.pdf`));
      expect(pages).toBe(1);
      expect(contents).toContain("Draft");
      expect(contents).toContain("1,853.20");
      if (layout === "statement") {
        expect(contents).toContain("USD 1,853.20");
        expect(contents.match(/Due date/g)).toHaveLength(1);
      }
      if (layout === "classic") expect(contents).toMatch(/From\s+Bill to/);
    }
    await page.getByText("Saved templates", { exact: true }).click();
    await page.getByLabel("Template name").fill("Classic agency invoice");
    await page.getByRole("button", { name: "Save as new" }).click();
    await expect(page.getByText("Template changes saved.")).toBeVisible();
    await picker.selectOption("ledger");
    await page.getByLabel("Use template").selectOption({ label: "Classic agency invoice" });
    await expect(picker).toHaveValue("classic");
    const oldRow = history.getByRole("listitem").filter({ hasText: "Version 1" });
    const oldPdf = await oldRow.getByRole("link", { name: "PDF", exact: true }).getAttribute("href");
    expect((await (await page.request.get(oldPdf)).body()).equals(readFileSync(path))).toBe(true);
    page.once("dialog", (dialog) => dialog.accept());
    await oldRow.getByRole("button", { name: "Open in editor" }).click();
    await expect(picker).toHaveValue("ledger");
    await save.click();
    await expect(page.getByText("Draft version 1 is already saved.", { exact: true })).toBeVisible({ timeout: 45_000 });
  } finally { await cleanup(userId); }
});

test("LaTeX artifacts are immutable, private, multipage and idempotent", async ({ browser, page, baseURL, isMobile }, testInfo) => {
  test.skip(isMobile, "Exercises the shared server endpoints once.");
  test.setTimeout(145_000);
  const actor = await signIn(page.request, baseURL);
  const strangerContext = await browser.newContext({ baseURL });
  const stranger = await signIn(strangerContext.request, baseURL);
  const headers = { Origin: baseURL };
  const createAgency = (request, name) => request.post("/api/invoices/agencies", { headers, data: { name } }).then((r) => readJson(r, 201));
  try {
    const { id } = await createAgency(page.request, "Northline Advisory QA");
    const other = await createAgency(strangerContext.request, "Second agency QA");
    const url = (operation, agency = id) => `/api/invoices/${operation}?agency=${agency}`;
    const post = (operation, data) => page.request.post(url(operation), { headers, data });
    const template = { name: "Ledger", settings: exampleInvoice.settings, company: exampleInvoice.company };
    const saved = await readJson(await post("template", { action: "create", template }), 200);
    const duplicate = await readJson(await post("template", { action: "duplicate", id: saved.id, name: "Ledger copy" }), 200);
    await readJson(await post("template", { action: "rename", id: duplicate.id, name: "International" }), 200);
    await readJson(await post("template", { action: "default", id: duplicate.id }), 200);
    await readJson(await post("rule", { client: exampleInvoice.client.name, requirements: { poRequired: true, compareHours: true, documents: ["Signed order"] } }), 200);
    const malformedImage = await readJson(await post("preview", { invoice: { ...exampleInvoice, assets: { logo: "aW52YWxpZA==" } } }), 422);
    expect(malformedImage.error.code).toBe("INVALID_IMAGE");

    const description = "Long description for reconciliation and billing. Design review, approved deliverables, agency handoff and documentation. ";
    const invoice = {
      ...exampleInvoice, currency: "KWD", settings: { ...template.settings, layout: "letterhead", font: "serif" },
      company: { ...exampleInvoice.company, name: "Électricité 東京 & Partners International Design and Reconciliation Services Worldwide" },
      client: { ...exampleInvoice.client, address: "International Client Address With Long Uninterrupted Name And Delivery Details\nProvidence" },
      assets: { logo: tinyPng },
      lines: Array.from({ length: 38 }, (_, index) => ({ ...exampleInvoice.lines[0], description: index ? `${index + 1}. ${description.repeat(2)}` : "Literal \\input{notes.tex} & 100% #1 $ _ and café" })),
    };
    const rejected = await readJson(await post("generate", { invoice: { ...invoice, dueDate: "2026-01-01" } }), 400);
    expect(rejected.error.fields[0].path).toBe("invoice.dueDate");
    const concurrent = await Promise.all([post("generate", { invoice }), post("generate", { invoice })]);
    expect(concurrent.map((r) => r.status()).sort()).toEqual([200, 201]);
    const [first, second] = await Promise.all(concurrent.map((r) => r.json()));
    expect(first.id).toBe(second.id);
    expect(first.version).toBe(1);
    const artifact = (format, agency) => `${url(`version/${first.id}`, agency)}&format=${format}`;
    const pdf = await page.request.get(artifact("pdf"));
    expect(pdf.headers()["content-type"]).toBe("application/pdf");
    const bytes = await pdf.body();
    const { pages, contents } = inspectPdf(bytes, testInfo.outputPath("invoice-multipage-kwd.pdf"));
    expect(pages).toBeGreaterThan(1);
    expect(contents).toContain("KWD");
    expect(contents).toContain("Électricité");
    expect(contents.replace(/\s+/g, "")).toContain("東京");
    expect(contents).toContain("\\input{notes.tex} & 100% #1");
    expect(contents).toContain("$ _ and café");
    expect(contents).toContain("38. Long description");
    const tex = await (await page.request.get(artifact("tex"))).text();
    expect(tex).toContain("\\textbackslash{}");
    expect(tex).not.toContain("\\input{notes.tex}");
    const bundle = unzipSync(await (await page.request.get(artifact("zip"))).body());
    expect(Object.keys(bundle).sort()).toEqual(["README.txt", "invoice.tex", "logo.png"]);
    expect(strFromU8(bundle["invoice.tex"])).toBe(tex);
    const snap = await readJson(await page.request.get(artifact("snapshot")), 200);
    expect(JSON.stringify(snap)).toContain("PO_REQUIRED");
    await readJson(await post("template", { action: "delete", id: duplicate.id }), 200);
    expect((await (await page.request.get(artifact("pdf"))).body()).equals(bytes)).toBe(true);
    expect((await strangerContext.request.get(url("catalog"))).status()).toBe(404);
    expect((await strangerContext.request.get(artifact("pdf"))).status()).toBe(404);
    expect((await strangerContext.request.get(artifact("pdf", other.id))).status()).toBe(404);
    expect((await strangerContext.request.post(url("template", other.id), { headers, data: { action: "delete", id: saved.id } })).status()).toBe(404);
    expect((await page.request.post(url("template"), { headers: { Origin: "https://example.com" }, data: { action: "delete", id: saved.id } })).status()).toBe(403);
    const revision = await readJson(await post("generate", { invoice: { ...exampleInvoice, purchaseOrder: "PO-42", approvedHours: "12.5", evidence: ["Signed order"] } }), 201);
    expect(revision.version).toBe(2);
    const catalog = await readJson(await page.request.get(url("catalog")), 200);
    expect(catalog.history.map(({ version }) => version)).toEqual([2, 1]);
    await page.goto("/workspace/invoice-designer");
    const original = page.getByRole("region", { name: "Version history" }).getByRole("listitem").filter({ hasText: "Version 1" });
    page.once("dialog", (dialog) => dialog.accept());
    await original.getByRole("button", { name: "Open in editor" }).click();
    const preview = page.getByRole("region", { name: "Invoice preview" });
    await expect(preview.getByRole("img", { name: `Rendered invoice, page 1 of ${pages}` })).toBeVisible({ timeout: 45_000 });
    await preview.getByRole("button", { name: "Next" }).click();
    await expect(preview.getByRole("img", { name: `Rendered invoice, page 2 of ${pages}` })).toBeVisible();
    await preview.getByRole("button", { name: "Previous" }).click();
    await expect(preview.getByRole("button", { name: "Previous" })).toBeDisabled();

    const compact = await readJson(await post("generate", { invoice: { ...invoice, settings: { ...invoice.settings, layout: "compact" } } }), 201);
    const compactResponse = await page.request.get(`${url(`version/${compact.id}`)}&format=pdf`);
    const compactPdf = inspectPdf(await compactResponse.body(), testInfo.outputPath("compact-multipage-kwd.pdf"));
    expect(compactPdf.pages).toBeGreaterThan(1);
    expect(compactPdf.pages).toBeLessThan(pages);
    expect(compactPdf.contents).toContain("38. Long description");

    const signed = await readJson(await post("generate", { invoice: {
      ...exampleInvoice, assets: { logo: tinyPng, signature: tinyPng, stamp: tinyPng },
    } }), 201);
    const source = await page.request.get(`${url(`version/${signed.id}`)}&format=zip`);
    const signedBundle = unzipSync(await source.body());
    expect(Object.keys(signedBundle).sort()).toEqual(["README.txt", "invoice.tex", "logo.png", "signature.png", "stamp.png"]);
    const readme = strFromU8(signedBundle["README.txt"]);
    const signedTex = strFromU8(signedBundle["invoice.tex"]);
    expect(readme).toMatch(/Compile in Overleaf[\s\S]*uploading this ZIP[\s\S]*XeLaTeX[\s\S]*invoice\.tex as the main document[\s\S]*Recompile/);
    expect(readme).toContain("Keep the included PNG files beside invoice.tex with their original filenames.");
    expect(readme).toContain("xelatex -no-shell-escape invoice.tex twice");
    expect(readme).toContain("Fonts and the TeX distribution are not bundled");
    for (const asset of ["logo.png", "signature.png", "stamp.png"]) {
      expect(signedTex).toContain(`{${asset}}`);
      expect(readme).toContain(asset);
      expect([...signedBundle[asset].subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    }
  } finally {
    await strangerContext.close();
    await cleanup(stranger);
    await cleanup(actor);
  }
});
