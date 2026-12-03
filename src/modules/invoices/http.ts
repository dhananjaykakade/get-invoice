import "server-only";

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { membershipChange } from "../agencies/memberships";
import { changeMembership, listMembers } from "../agencies/repository";
import { AuthRequestError, readBody } from "../auth/http";
import { getAuthConfig, getVerifiedUser } from "../auth/supabase";
import { clientChange } from "../clients/contracts";
import { changeClient, listClients } from "../clients/repository";
import { agencyNameSchema, ruleSchema, templateSchema } from "./domain";
import { invoiceGenerationSchema, previewInvoice } from "./generation";
import { createAgency, changeTemplate, generateDraft, InvoiceError, listAgencies, readCatalog, readVersion, reviewDraft, saveDirectoryRule, saveRule } from "./repository";
import { RenderError } from "./renderer";

const uid = z.uuid();
const templateName = z.string().trim().min(1).max(70);
const templateAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), template: templateSchema }),
  z.strictObject({ action: z.literal("update"), id: uid, template: templateSchema }),
  z.strictObject({ action: z.literal("rename"), id: uid, name: templateName }),
  z.strictObject({ action: z.literal("duplicate"), id: uid, name: templateName }),
  z.strictObject({ action: z.literal("delete"), id: uid }),
  z.strictObject({ action: z.literal("default"), id: uid }),
]);
const ruleAction = z.union([
  z.strictObject({ client: z.string().trim().min(1).max(160), requirements: ruleSchema }),
  z.strictObject({ clientId: uid, expectedVersion: z.int().nonnegative(), requirements: ruleSchema }),
]);
const draftAction = z.strictObject({ invoice: invoiceGenerationSchema("agency-draft") });
const agencyAction = z.strictObject({ name: agencyNameSchema });
const downloads = { pdf: "application/pdf", tex: "text/plain; charset=utf-8", zip: "application/zip" } as const;
const requests = new Map<string, { count: number; until: number }>();

const requestLimits = { preview: 30, generate: 10, memberships: 20, clients: 20, rules: 20 };

function limit(actor: string, kind: keyof typeof requestLimits) {
  const now = Date.now();
  for (const [key, value] of requests) if (value.until <= now) requests.delete(key);
  const key = `${actor}:${kind}`;
  const existing = requests.get(key);
  if ((existing?.count ?? 0) >= requestLimits[kind]) throw new InvoiceError(429, "RATE_LIMITED");
  requests.set(key, { count: (existing?.count ?? 0) + 1, until: existing?.until ?? now + 60_000 });
}

export async function handleInvoice(request: NextRequest, parts: string[]) {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "private, no-store", "X-Request-Id": requestId, "X-Content-Type-Options": "nosniff" };
  const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
  const [operation, versionId] = parts;

  try {
    const user = await getVerifiedUser();
    if (!user) throw new InvoiceError(401, "AUTH_REQUIRED");
    const write = request.method === "POST";
    if (write && request.headers.get("origin") !== getAuthConfig()?.origin) throw new InvoiceError(403, "ORIGIN_FORBIDDEN");

    if (operation === "agencies" && parts.length === 1) {
      return write ? json(await createAgency(user.id, agencyAction.parse(await readBody(request)).name), 201) : json(await listAgencies(user.id));
    }

    const agency = uid.safeParse(request.nextUrl.searchParams.get("agency"));
    if (!agency.success) throw new InvoiceError(400, "AGENCY_REQUIRED");
    const tenant = { actor: user.id, agency: agency.data };

    if (operation === "memberships" && parts.length === 1) {
      if (!write) return json(await listMembers(tenant));
      const change = membershipChange.parse(await readBody(request));
      limit(user.id, "memberships");
      return json(await changeMembership(tenant, change));
    }
    if (operation === "clients" && parts.length === 1) {
      if (!write) return json(await listClients(tenant));
      const change = clientChange.parse(await readBody(request, 8_192));
      limit(user.id, "clients");
      return json(await changeClient(tenant, change), change.action === "create" ? 201 : 200);
    }
    if (operation === "catalog" && !write && parts.length === 1) return json(await readCatalog(tenant));
    if (operation === "template" && write && parts.length === 1) return json(await changeTemplate(tenant, templateAction.parse(await readBody(request, 8_192))));
    if (operation === "rule" && write && parts.length === 1) {
      const body = ruleAction.parse(await readBody(request, 8_192));
      limit(user.id, "rules");
      return json("clientId" in body ? await saveDirectoryRule(tenant, body.clientId, body.expectedVersion, body.requirements) : await saveRule(tenant, body.client, body.requirements));
    }
    if ((operation === "preview" || operation === "generate") && write && parts.length === 1) {
      const { invoice: snapshot } = draftAction.parse(await readBody(request, 1_080_000));
      limit(user.id, operation);
      if (operation === "generate") {
        const result = await generateDraft(tenant, snapshot);
        return json(result, result.reused ? 200 : 201);
      }
      const review = await reviewDraft(tenant, snapshot);
      return json({ ...review, ...await previewInvoice(snapshot) });
    }
    if (operation === "version" && !write && parts.length === 2 && uid.safeParse(versionId).success) {
      const format = request.nextUrl.searchParams.get("format");
      if (format === "snapshot") return json(await readVersion(tenant, versionId, format));
      if (format !== "pdf" && format !== "tex" && format !== "zip") throw new InvoiceError(400, "INVALID_DOWNLOAD_FORMAT");
      const content = await readVersion(tenant, versionId, format);
      if (typeof content !== "string" && !Buffer.isBuffer(content)) throw new Error("Invalid artifact");
      return new Response(typeof content === "string" ? content : Uint8Array.from(content), { headers: {
        ...headers, "Content-Type": downloads[format], "Content-Disposition": `attachment; filename="invoice-${versionId}.${format}"`,
      } });
    }
    throw new InvoiceError(404, "ROUTE_NOT_FOUND");
  } catch (error) {
    if (error instanceof z.ZodError) return json({ error: {
      code: "INVALID_INPUT", requestId, fields: error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
    } }, 400);
    if (error instanceof InvoiceError) return json({ error: { code: error.code, requestId } }, error.status);
    if (error instanceof AuthRequestError) {
      const status = error.code === "BODY_TOO_LARGE" ? 413 : error.code === "UNSUPPORTED_MEDIA_TYPE" ? 415 : 400;
      const code = error.code === "INVALID_AUTH_INPUT" ? "INVALID_INPUT" : error.code;
      return json({ error: { code, requestId } }, status);
    }
    if (error instanceof RenderError) return json({ error: { code: error.code, requestId } }, error.code === "INVALID_IMAGE" || error.code === "PDF_LAYOUT_UNSUPPORTED" ? 422 : 503);
    console.error(JSON.stringify({ event: "invoice.request_failed", requestId }));
    return json({ error: { code: "INVOICE_UNAVAILABLE", requestId } }, 503);
  }
}
