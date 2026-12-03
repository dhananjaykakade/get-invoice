"use client";

import { Badge, Button, Callout } from "@radix-ui/themes";
import { FileTextIcon, InfoCircledIcon } from "@radix-ui/react-icons";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ClientRecord } from "../clients/contracts";
import { invoiceSchema, newInvoice, visibleTotals, type ClientRule, type Invoice, type InvoiceFinding } from "./domain";
import { Field, InvoiceFields, Section } from "./editor-fields";
import type { Agency, SavedTemplate, RuleVersion, DirectoryRuleVersion, HistoryEntry } from "./repository";

type Catalog = { templates: SavedTemplate[]; rules: RuleVersion[]; directoryRules: DirectoryRuleVersion[]; history: HistoryEntry[] };
type Preview = { pages: number; images: string[]; findings: InvoiceFinding[] };
type ActionError = { code: string; fields?: { path: string; message: string }[] };
const emptyRule: ClientRule = { poRequired: false, compareHours: false, documents: [] };
const errors: Record<string, string> = {
  AUTH_REQUIRED: "Sign in again to continue.", AGENCY_NOT_FOUND: "This agency is unavailable to your account.",
  WORKSPACE_UNAVAILABLE: "The invoice workspace database is unavailable.", OWNER_REQUIRED: "An agency owner can change this setting.",
  RENDER_UNAVAILABLE: "The LaTeX renderer is unavailable. Try again once the service is running.",
  RENDER_BUSY: "The LaTeX renderer is busy. Try again in a moment.",
  PDF_LAYOUT_UNSUPPORTED: "This draft could not be typeset. Try a shorter field or a supported script.",
  INVALID_IMAGE: "An image is invalid or exceeds the supported dimensions. Replace it with a smaller PNG or JPEG.",
  RATE_LIMITED: "Too many requests. Try again in a minute.", VERSION_QUOTA: "This agency has reached its draft history limit.",
  RULE_QUOTA: "This agency has reached its client rule history limit.",
  RULE_CHANGED: "These rules changed since you opened the draft. Review the latest rules before saving again.",
  CLIENT_NOT_FOUND: "The linked client is unavailable to this agency.", CLIENT_ARCHIVED: "Restore this client in the directory before editing its rules.",
  NAME_OR_VERSION_EXISTS: "That name already exists in this agency.",
};

class RequestError extends Error {
  constructor(readonly failure: ActionError) { super(errors[failure.code] ?? "The request could not be completed. Try again."); }
}

async function request<T>(path: string, agency?: string, data?: object, signal?: AbortSignal, format?: "snapshot"): Promise<T> {
  const res = await fetch(`/api/invoices/${path}${agency ? `?agency=${agency}` : ""}${format ? `&format=${format}` : ""}`, {
    signal, method: data ? "POST" : "GET", headers: data ? { "Content-Type": "application/json" } : {}, body: data && JSON.stringify(data),
  });
  const payload = await res.json();
  if (!res.ok) throw new RequestError(payload.error);
  return payload;
}

function lines(value: string) { return value.split("\n").map((item) => item.trim()).filter(Boolean); }

export function InvoiceDesigner({ today }: { today: string }) {
  const [agencies, setAgencies] = useState<Agency[] | null>(null);
  const [agencyId, setAgencyId] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [savedClients, setSavedClients] = useState<ClientRecord[]>([]);
  const [clientLoadFailed, setClientLoadFailed] = useState(false);
  const [invoice, setInvoice] = useState<Invoice>(() => newInvoice(today));
  const [templateId, setTemplateId] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [rule, setRule] = useState(emptyRule);
  const [ruleConflict, setRuleConflict] = useState(false);
  const [documentText, setDocumentText] = useState("");
  const [evidenceText, setEvidenceText] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [renderedInput, setRenderedInput] = useState<string | null>(null);
  const [renderedPolicy, setRenderedPolicy] = useState<number | undefined>();
  const [previewError, setPreviewError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [zoom, setZoom] = useState("100");
  const [feedback, setFeedback] = useState("");
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);
  const operation = useRef(false);
  const [setupReload, setSetupReload] = useState(0);
  const agency = agencies?.find(({ id }) => id === agencyId);
  const selectedTemplate = catalog?.templates.find(({ id }) => id === templateId);

  const parsed = invoiceSchema.safeParse(invoice);
  const serialized = parsed.success ? JSON.stringify(parsed.data) : null;
  const totals = parsed.success ? visibleTotals(parsed.data) : null;

  useEffect(() => {
    let live = true;
    void request<Agency[]>("agencies").then((list) => {
      if (!live) return;
      setAgencies(list);
      setAgencyId(current => list.some(({ id }) => id === current) ? current : (list[0]?.id ?? ""));
    }).catch(() => { if (live) setFeedback("Could not load the invoice workspace. Check the local database setup and try again."); });
    return () => { live = false; };
  }, [setupReload]);

  useEffect(() => {
    if (!agencyId) return;
    let live = true;
    void request<Catalog>("catalog", agencyId).then((data) => {
      if (!live) return;
      setCatalog(data);
      const preferred = data.templates.find(({ is_default }) => is_default);
      if (preferred) {
        setTemplateId(preferred.id);
        setTemplateName(preferred.name);
        setInvoice(current => ({ ...current, company: preferred.company, settings: preferred.settings }));
      }
    }).catch(() => { if (live) setFeedback("Could not load the selected agency."); });
    return () => { live = false; };
  }, [agencyId]);

  useEffect(() => {
    if (!agencyId) return;
    const controller = new AbortController();
    void request<ClientRecord[]>("clients", agencyId, undefined, controller.signal).then((data) => {
      if (!controller.signal.aborted) setSavedClients(data);
    }).catch(() => { if (!controller.signal.aborted) setClientLoadFailed(true); });
    return () => controller.abort();
  }, [agencyId]);

  const activeClients = savedClients.filter(({ archived }) => !archived);
  const linkedClient = savedClients.find(({ id }) => id === invoice.clientId);
  const legacyKey = invoice.clientId ? undefined : invoice.client.name.trim().toLowerCase();
  const matchedRule = invoice.clientId
    ? catalog?.directoryRules.find(({ client_id }) => client_id === invoice.clientId)
    : catalog?.rules.find(({ client_key }) => client_key === legacyKey);
  const canEditRules = agency?.role === "owner" && !!catalog && (!invoice.clientId || (!!linkedClient && !linkedClient.archived));
  useEffect(() => {
    setRule(matchedRule?.requirements ?? emptyRule);
    setDocumentText(matchedRule?.requirements.documents.join("\n") ?? "");
    setRuleConflict(false);
  }, [matchedRule, invoice.clientId, legacyKey]);

  const policyVersion = matchedRule?.version;
  useEffect(() => {
    if (!serialized || !agencyId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const invoice: Invoice = JSON.parse(serialized);
      void request<Preview>("preview", agencyId, { invoice }, controller.signal).then((result) => {
        if (controller.signal.aborted) return;
        setPreview(result);
        setRenderedInput(serialized);
        setRenderedPolicy(policyVersion);
        setPreviewError("");
        setPageIndex((index) => Math.min(index, result.pages - 1));
      }).catch((error: unknown) => {
        if (!controller.signal.aborted) setPreviewError(error instanceof Error ? error.message : "Preview is unavailable.");
      });
    }, 950);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [agencyId, serialized, policyVersion, retry]);

  function report(error: unknown) {
    if (error instanceof RequestError && error.failure.fields?.length) {
      setFeedback("Check the fields below and try again.");
      setFieldErrors(error.failure.fields.map(({ path, message }) => `${path.replace(/^invoice\./u, "")}: ${message}`));
    } else setFeedback(error instanceof Error ? error.message : "The request could not be completed.");
  }

  async function run(action: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    setPending(true);
    setFeedback("");
    setFieldErrors([]);
    setSuccess("");
    try { await action(); } catch (error) { report(error); } finally { operation.current = false; setPending(false); }
  }

  async function refreshCatalog() { setCatalog(await request<Catalog>("catalog", agencyId)); }

  function selectAgency(id: string) {
    if (!window.confirm("Switch agencies? Unsaved edits in this editor will be cleared.")) return;
    setInvoice(newInvoice(today)); setCatalog(null); setPreview(null); setRenderedInput(null); setPreviewError("");
    setPageIndex(0); setTemplateId(""); setTemplateName(""); setEvidenceText(""); setFeedback(""); setSuccess(""); setFieldErrors([]);
    setSavedClients([]); setClientLoadFailed(false);
    setAgencyId(id);
  }

  function copyClient(id: string) {
    const saved = savedClients.find((client) => client.id === id);
    if (!saved) return;
    const { name, address, email, taxId } = saved;
    const client = { name, address, email, taxId };
    if (Object.values(invoice.client).some(Boolean) && !window.confirm("Replace this draft’s client details? Review any purchase order, hours and evidence entered for the previous client.")) return;
    setInvoice((current) => ({ ...current, client, clientId: saved.id }));
  }

  function copyLegacyRules(key: string) {
    const legacy = catalog?.rules.find(({ client_key }) => client_key === key);
    if (!legacy) return;
    setRule(legacy.requirements);
    setDocumentText(legacy.requirements.documents.join("\n"));
  }

  function saveClientRules() {
    const target = invoice.clientId ? { clientId: invoice.clientId, expectedVersion: matchedRule?.version ?? 0 } : { client: invoice.client.name };
    void run(async () => {
      try {
        await request("rule", agencyId, { ...target, requirements: { ...rule, documents: lines(documentText) } });
      } catch (error) {
        if (error instanceof RequestError && error.failure.code === "RULE_CHANGED") setRuleConflict(true);
        throw error;
      }
      await refreshCatalog();
      setSuccess("Client requirements saved.");
    });
  }

  function applyTemplate(id: string) {
    const template = catalog?.templates.find((item) => item.id === id);
    setTemplateId(id);
    setTemplateName(template?.name ?? "");
    if (template) setInvoice((current) => ({ ...current, company: template.company, settings: template.settings }));
  }

  function templateAction(action: "create" | "update" | "rename" | "duplicate" | "default" | "delete") {
    if (action === "delete" && !window.confirm("Delete this saved template? Existing invoices keep their saved source and PDF.")) return;
    const template = { name: templateName, company: invoice.company, settings: invoice.settings };
    const data = action === "create" ? { action, template } : action === "update" ? { action, id: templateId, template } :
      action === "rename" || action === "duplicate" ? { action, id: templateId, name: templateName } : { action, id: templateId };
    void run(async () => {
      const result = await request<{ id: string }>("template", agencyId, data);
      await refreshCatalog();
      setTemplateId(action === "delete" ? "" : result.id);
      if (action === "delete") setTemplateName("");
      setSuccess(action === "delete" ? "Template deleted." : "Template changes saved.");
    });
  }

  function generate(event: FormEvent) {
    event.preventDefault();
    if (!parsed.success) {
      setFeedback("Complete the required invoice fields and correct any invalid values.");
      setFieldErrors(parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`));
      return;
    }
    void run(async () => {
      const result = await request<{ version: number; reused: boolean }>("generate", agencyId, { invoice: parsed.data });
      await refreshCatalog();
      setSuccess(result.reused ? `Draft version ${result.version} is already saved.` : `Draft version ${result.version} saved. Downloads are in Version history.`);
    });
  }

  function openDraft(item: HistoryEntry) {
    if (!window.confirm(`Open ${item.number} version ${item.version}? Unsaved edits in this editor will be replaced.`)) return;
    void run(async () => {
      const { invoice } = await request<{ invoice: Invoice }>(`version/${item.id}`, agencyId, undefined, undefined, "snapshot");
      setInvoice(invoice);
      setEvidenceText(invoice.evidence.join("\n"));
      setTemplateId("");
      setTemplateName("");
      setPreview(null);
      setPreviewError("");
      setRenderedInput(null);
      setPageIndex(0);
      setRetry((value) => value + 1);
      setSuccess(`Version ${item.version} opened for editing. Previously saved files are preserved.`);
    });
  }

  const feedbackView = feedback && <Callout.Root color="red" role="alert"><Callout.Icon><InfoCircledIcon /></Callout.Icon><div>
    <Callout.Text>{feedback}</Callout.Text>{fieldErrors.length > 0 && <ul>{fieldErrors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
  </div></Callout.Root>;
  const previewCurrent = preview && renderedInput === serialized && renderedPolicy === policyVersion && !previewError;

  return <div className="designer">
    <header className="workspace-page-heading designer-heading"><div><h1>Invoice designer</h1><p>Prepare, review and save an invoice draft.</p></div>
      {agency && <div className="designer-heading-actions">
        <label className="designer-field designer-agency">Agency<select value={agencyId} disabled={pending} onChange={(e) => selectAgency(e.target.value)}>
          {agencies?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <Button className="workspace-primary" form="invoice-draft-form" type="submit" size="3" disabled={pending}>{pending ? "Working…" : "Save draft and generate PDF"}</Button>
      </div>}
    </header>
    {feedbackView}
    {success && <Callout.Root color="teal" role="status"><Callout.Text>{success}</Callout.Text></Callout.Root>}
    {!agencies && (feedback ? <Button type="button" variant="outline" onClick={() => { setFeedback(""); setSetupReload((count) => count + 1); }}>Retry workspace load</Button> : <div className="skeleton skeleton-queue" role="status" aria-label="Loading agencies" />)}
    {agencies?.length === 0 && <form className="designer-setup" onSubmit={(event) => {
      event.preventDefault(); void run(async () => {
        const created = await request<{ id: string }>("agencies", undefined, { name: agencyName });
        const list = await request<Agency[]>("agencies");
        setAgencies(list); setAgencyId(created.id);
      });
    }}>
      <h2>Set up your agency</h2><p>Drafts and templates are saved to your agency’s private workspace.</p>
      <Field label="Agency name" value={agencyName} change={setAgencyName} />
      <Button className="workspace-primary" type="submit" disabled={pending || !agencyName.trim()}>Create agency</Button>
    </form>}
    {agency && <div className="designer-split">
      <form id="invoice-draft-form" className="designer-form" onSubmit={generate}>
        <div className="designer-panel-heading"><h2>Edit draft</h2><Badge variant="outline" color="gray">Draft</Badge><a className="designer-mobile-jump" href="#preview-title">Preview</a></div>
        <InvoiceFields invoice={invoice} update={(patch) => setInvoice((current) => ({ ...current, ...(typeof patch === "function" ? patch(current) : patch) }))} fail={setFeedback} totals={totals?.lines}>
          {activeClients.length > 0 && <label className="designer-field">Copy saved client
            <select value="" onChange={(event) => copyClient(event.target.value)}>
              <option value="">Select a client</option>
              {activeClients.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>}
          {clientLoadFailed && <p className="designer-muted">Saved clients are unavailable. You can enter the billing details below.</p>}
        </InvoiceFields>
        <Section title="Client rules and evidence">
          {invoice.clientId ? <div className="designer-rule-source">
            <p className="designer-muted"><strong>Directory client</strong> {linkedClient?.name ?? "Saved client"}{linkedClient?.archived ? " (archived)" : ""}.
              {matchedRule ? ` Rule revision ${matchedRule.version}.` : " No directory rules saved."} Rules stay linked when the billing name changes.</p>
            <Button type="button" variant="outline" color="gray" disabled={pending} onClick={() => setInvoice((current) => ({ ...current, clientId: undefined }))}>Use name-based rules</Button>
          </div> : <p className="designer-muted"><strong>Name-based rules.</strong> Choose a saved client to link this draft to their directory rules.</p>}
          {invoice.clientId && !matchedRule && canEditRules && !!catalog?.rules.length && <div>
            <label className="designer-field">Copy name-based rules
              <select value="" onChange={(event) => copyLegacyRules(event.target.value)} disabled={pending}>
                <option value="">Choose an existing policy</option>
                {catalog.rules.map(({ client_key }) => <option key={client_key} value={client_key}>{client_key}</option>)}
              </select>
            </label>
            <p className="designer-muted">Review the copied requirements and save to apply them to this client.</p>
          </div>}
          <label className="designer-check"><input type="checkbox" checked={rule.poRequired} disabled={!canEditRules || pending} onChange={(e) => setRule({ ...rule, poRequired: e.target.checked })} /> Purchase order required</label>
          <label className="designer-check"><input type="checkbox" checked={rule.compareHours} disabled={!canEditRules || pending} onChange={(e) => setRule({ ...rule, compareHours: e.target.checked })} /> Compare billed and approved hours</label>
          {canEditRules ? <><Field label="Required documents, one per line" value={documentText} change={setDocumentText} multiline />
            {ruleConflict ? <div className="designer-rule-source">
              <p className="designer-muted">Loading the latest rules will replace your unsaved rule edits.</p>
              <Button type="button" variant="outline" disabled={pending} onClick={() => void run(async () => { await refreshCatalog(); setRuleConflict(false); })}>Load latest rules</Button>
            </div> : <Button type="button" variant="outline" disabled={pending || (!invoice.clientId && !invoice.client.name.trim())} onClick={saveClientRules}>Save client rules</Button>}
          </> : documentText && <p className="designer-muted">Required documents: {documentText.replaceAll("\n", ", ")}</p>}
          <p className="designer-muted">Entered evidence still requires review before submission.</p>
          <Field label="Approved hours from timesheet" value={invoice.approvedHours} numeric change={(approvedHours) => setInvoice({ ...invoice, approvedHours })} />
          <Field label="Documents available, one per line" value={evidenceText} multiline change={(value) => { setEvidenceText(value); setInvoice({ ...invoice, evidence: lines(value) }); }} />
        </Section>
        <Section title="Saved templates">
          <label className="designer-field">Use template<select value={templateId} onChange={(e) => applyTemplate(e.target.value)} disabled={pending}>
            <option value="">Choose an agency template</option>{catalog?.templates.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_default ? " (default)" : ""}</option>)}
          </select></label>
          {agency.role === "owner" && <>
            <Field label="Template name" value={templateName} change={setTemplateName} />
            <div className="designer-actions">
              <Button type="button" variant="outline" disabled={pending || !templateName.trim()} onClick={() => templateAction("create")}>Save as new</Button>
              {selectedTemplate && <>
                <Button type="button" variant="outline" disabled={pending} onClick={() => templateAction("update")}>Save settings</Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => templateAction("rename")}>Rename</Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => templateAction("duplicate")}>Duplicate</Button>
                <Button type="button" variant="outline" disabled={pending || selectedTemplate.is_default} onClick={() => templateAction("default")}>Set default</Button>
                <Button type="button" variant="soft" color="red" disabled={pending} onClick={() => templateAction("delete")}>Delete</Button>
              </>}
            </div>
          </>}
        </Section>
      </form>
      <div className="designer-document">
        <section className="designer-preview" aria-labelledby="preview-title">
          <div className="designer-panel-heading"><h2 id="preview-title">Invoice preview</h2>
            <label className="designer-zoom">Zoom<select value={zoom} onChange={(e) => setZoom(e.target.value)}><option value="75">75%</option><option value="100">Fit</option><option value="125">125%</option><option value="150">150%</option></select></label>
          </div>
          <div className="designer-preview-area">
            {preview ? <div className="designer-preview-scroll">
              {/* The image is a private raster of the rendered page, generated locally. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={`designer-paper${zoom === "100" ? " designer-paper-fit" : ""}`} src={`data:image/png;base64,${preview.images[pageIndex]}`} width={665} height={940} style={{ width: `${zoom}%` }} alt={`Rendered invoice, page ${pageIndex + 1} of ${preview.pages}`} />
            </div> : <div className="designer-preview-empty" role="status">
              {serialized && !previewError ? <><div className="skeleton designer-preview-skeleton" aria-hidden="true" /><p>Rendering the invoice…</p></> : <><FileTextIcon width={30} height={30} aria-hidden="true" /><p>Add an invoice number, company, client and line item to preview the PDF.</p></>}
            </div>}
          </div>
          <div className="designer-pagination">
            <Button type="button" variant="outline" color="gray" onClick={() => setPageIndex(pageIndex - 1)} disabled={pageIndex < 1}>Previous</Button>
            <p role="status">{preview ? `Page ${pageIndex + 1} of ${preview.pages}` : "No pages yet"}</p>
            <Button type="button" variant="outline" color="gray" onClick={() => setPageIndex(pageIndex + 1)} disabled={!preview || pageIndex >= preview.pages - 1}>Next</Button>
          </div>
          {previewError && <div className="designer-preview-message" role="alert">{previewError} <Button type="button" variant="outline" disabled={!serialized} onClick={() => { setPreviewError(""); setRetry((count) => count + 1); }}>Retry preview</Button></div>}
          {preview && !previewCurrent && !previewError && <p className="designer-preview-message" role="status">{serialized ? "Updating preview…" : "Showing the last valid preview. Check the invoice fields."}</p>}
        </section>
        {totals && <section className="designer-summary" aria-label="Financial summary">
          <h2>Financial summary</h2><dl>{([ ["subtotal", "Subtotal"], ["discounts", "Discounts"], ["taxes", "Taxes"], ["charges", "Additional charges"], ["total", "Grand total"], ["paid", "Amount paid"], ["balance", "Outstanding balance"] ] as const).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{invoice.currency} {totals[key]}</dd></div>)}</dl>
        </section>}
        <section className="designer-summary" aria-labelledby="designer-review-title">
          <h2 id="designer-review-title">Compliance review</h2><p className="designer-muted">Drafts can be downloaded with unresolved checks. Review the evidence before submission.</p>
          {previewCurrent ? preview.findings.length ? <ul className="designer-findings">{preview.findings.map((finding, index) => <li key={index}>
            <Badge color={finding.severity === "blocker" ? "red" : "amber"}>{finding.severity === "blocker" ? "Blocker" : "Warning"}</Badge>
            <div className="finding-values"><div><strong>Expected</strong><p>{finding.expected}</p></div><div><strong>Actual</strong><p>{finding.actual}</p></div></div>
            <p>{finding.explanation}</p>
          </li>)}</ul> : <p className="designer-muted">No discrepancies against the saved client rule.</p> : <p className="designer-muted">The current draft has pending checks.</p>}
        </section>
      </div>
      <section className="designer-history" aria-labelledby="designer-history-title">
        <h2 id="designer-history-title">Version history</h2>
        {!catalog ? <div className="skeleton skeleton-line" role="status" aria-label="Loading history" /> : catalog.history.length === 0 ? <p className="designer-muted">Saved drafts and downloads will appear here.</p> : <>
          <p className="designer-muted" id="invoice-overleaf-help">
            <strong>Compile in Overleaf.</strong> Upload the <strong>Source package</strong> ZIP as a new project to include the logo, signature, and stamp when used. In Overleaf’s Compiler settings, select <strong>XeLaTeX</strong>, set <code>invoice.tex</code> as the main document, then select <strong>Recompile</strong>. Keep the PNG files beside <code>invoice.tex</code> with their original filenames.
          </p>
          <ul>
            {catalog.history.map((item) => <li key={item.id}><div><strong>{item.number} · Version {item.version}</strong><p>{item.client} · {item.pages} {item.pages === 1 ? "page" : "pages"} · {String(item.created_at).slice(0, 10)}</p></div>
              <div className="designer-actions">
                <Button type="button" variant="outline" color="gray" disabled={pending} onClick={() => openDraft(item)}>Open in editor</Button>
                {([ ["pdf", "PDF"], ["tex", "LaTeX source"], ["zip", "Source package"] ] as const).map(([format, label]) => <a key={format}
                  href={`/api/invoices/version/${item.id}?agency=${agencyId}&format=${format}`}
                  aria-describedby={format === "pdf" ? undefined : "invoice-overleaf-help"}>{label}</a>)}
              </div>
            </li>)}
          </ul>
        </>}
      </section>
    </div>}
  </div>;
}
