"use client";

import { SignOutButton } from "@clerk/nextjs";
import { Button as AstryxButton } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Theme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { FileTextIcon } from "@radix-ui/react-icons";
import { Button, Callout } from "@radix-ui/themes";
import { useRef, useState, type ComponentProps, type FormEvent } from "react";
import { Field, InvoiceFields } from "../invoices/editor-fields";
import { invoiceSchema, newInvoice, visibleTotals, type Invoice } from "../invoices/domain";
import { TaxCalculator } from "./tax-calculator";
import { LineTaxPicker } from "./line-tax-picker";
import { SavedContacts } from "./saved-contacts";

type InvoicePreview = { pages: number; images: string[]; input: Invoice };

const previewMessages: Record<string, string> = {
  AUTH_REQUIRED: "Your session ended. Sign in again before previewing your invoice.",
  INVALID_INPUT: "Check the invoice details and try again.",
  INVALID_IMAGE: "Remove or replace the rejected branding image, then try again.",
  PDF_LAYOUT_UNSUPPORTED: "The invoice did not fit its layout. Shorten long text or choose another layout.",
  RATE_LIMITED: "Too many previews in a short time. Wait a minute, then try again.",
};
const downloadMessages: Record<string, string> = {
  ...previewMessages,
  AUTH_REQUIRED: "Your session ended. Sign in again to prepare your downloads.",
  RATE_LIMITED: "Too many download requests. Wait a minute, then try again.",
  DOCUMENT_QUOTA: "This account has reached its document storage limit. Previously generated downloads remain available.",
};

function FreelancerField(props: ComponentProps<typeof Field>) {
  const { label, value, change, multiline, type, numeric, example, hint } = props;
  if (type === "date") return <Field {...props} description={hint} />;
  const placeholder = example ? `e.g. ${example}` : undefined;
  if (multiline) return <TextArea label={label} value={value} onChange={change} placeholder={placeholder} description={hint} rows={2} size="lg" containerClassName="freelancer-field" controlClassName="freelancer-textarea" />;
  return <TextInput label={label} value={value} onChange={change} placeholder={placeholder} description={hint} type={type} inputMode={numeric ? "decimal" : undefined} size="lg" containerClassName="freelancer-field" controlClassName="freelancer-input" />;
}

export function FreelancerEditor({ today }: { today: string }) {
  const [invoice, setInvoice] = useState(() => newInvoice(today));
  const [taxCountry, setTaxCountry] = useState("");
  const [preview, setPreview] = useState<InvoicePreview | null>(null);
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [download, setDownload] = useState<{ id: string; input: Invoice } | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const requestPending = useRef(false);
  const parsed = invoiceSchema.safeParse(invoice);
  const totals = parsed.success ? visibleTotals(parsed.data) : undefined;
  const currentDownload = download?.input === invoice ? download : null;

  function update(patch: Partial<Invoice> | ((current: Invoice) => Partial<Invoice>)) {
    setInvoice((current) => ({ ...current, ...(typeof patch === "function" ? patch(current) : patch) }));
    setDownloadError("");
  }

  async function publish() {
    if (requestPending.current || preview?.input !== invoice || !parsed.success) return;
    requestPending.current = true;
    setPublishing(true);
    setDownloadError("");
    try {
      const response = await fetch("/api/freelancer/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoice: parsed.data }),
      });
      const result = await response.json();
      if (!response.ok) {
        setDownloadError(downloadMessages[result.error?.code] ?? "Downloads could not be prepared. Try again.");
        return;
      }
      setDownload({ id: result.id, input: invoice });
    } catch {
      setDownloadError("Downloads could not be prepared. Try again.");
    } finally {
      requestPending.current = false;
      setPublishing(false);
    }
  }

  async function render(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestPending.current) return;
    if (!parsed.success) {
      const incomplete = !invoice.number.trim() || !invoice.company.name.trim() || !invoice.client.name.trim() || invoice.lines.some((line) => !line.description.trim());
      setError(incomplete ? "Enter an invoice number, company name, client name and a description for each line item." : parsed.error.issues[0].message);
      return;
    }

    requestPending.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/freelancer/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoice: parsed.data }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(previewMessages[result.error?.code] ?? "The preview is temporarily unavailable. Try again.");
        return;
      }
      setPreview({ pages: result.pages, images: result.images, input: invoice });
      setPage(0);
    } catch {
      setError("The preview could not load. Try again.");
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  }

  return <Theme theme={neutralTheme} mode="light"><main className="freelancer-editor">
    <div className="freelancer-editor-heading">
      <div>
        <h1>Create invoice</h1>
        <p className="form-intro">Add the billing details and line items, then check the rendered invoice.</p>
      </div>
      <SignOutButton redirectUrl="/freelancer/sign-in">
        <Button type="button" variant="outline" color="gray">Sign out</Button>
      </SignOutButton>
    </div>

    <nav className="freelancer-section-nav" aria-label="Invoice sections">
      <a href="#invoice-details">Invoice details</a>
      <a href="#invoice-parties">Company and client</a>
      <a href="#invoice-items">Line items</a>
      <a className="designer-mobile-jump" href="#freelancer-preview">View preview</a>
    </nav>

    <div className="designer-split freelancer-split">
      <form className="designer-form freelancer-form" noValidate onSubmit={render}>
        <div className="designer-panel-heading">
          <h2>Invoice worksheet</h2>
          <AstryxButton className="freelancer-preview-action" type="submit" variant="primary" size="lg" isDisabled={publishing} isLoading={pending} label={pending ? "Preparing preview…" : "Preview invoice"} />
        </div>
        {error && <Callout.Root className="freelancer-editor-error" color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>}
        <InvoiceFields invoice={invoice} update={update} fail={setError} totals={totals?.lines} Input={FreelancerField}
          contactControls={<SavedContacts invoice={invoice} update={update} />}
          taxControls={<TaxCalculator country={taxCountry} setCountry={setTaxCountry} apply={(taxLabel, tax) => update((current) => ({
            taxLabel, lines: current.lines.map((line) => ({ ...line, tax, taxTreatment: undefined })),
          }))} />}
          lineTaxControl={(index) => <LineTaxPicker country={taxCountry} line={index + 1} value={invoice.lines[index]} label={invoice.taxLabel}
            change={(selection) => update((current) => ({
              lines: current.lines.map((line, i) => i === index ? { ...line, ...selection } : line),
            }))} />} />
      </form>

      <div className="designer-document freelancer-document">
        <section className="designer-preview" aria-labelledby="freelancer-preview" aria-busy={pending}>
          <div className="designer-panel-heading"><h2 id="freelancer-preview">Invoice preview</h2></div>
          {preview ? <>
            <div className="designer-preview-area">
              {/* The shared renderer returns a private, bounded PNG for each page. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="designer-paper freelancer-paper" src={`data:image/png;base64,${preview.images[page]}`} alt={`Rendered invoice, page ${page + 1} of ${preview.pages}`} />
            </div>
            {preview.pages > 1 && <div className="designer-pagination" aria-label="Preview pages">
              <Button type="button" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <span>Page {page + 1} of {preview.pages}</span>
              <Button type="button" variant="outline" disabled={page === preview.pages - 1} onClick={() => setPage(page + 1)}>Next</Button>
            </div>}
            <p className="designer-preview-message" role="status">{pending ? "Updating preview…" : preview.input !== invoice ? "Showing the last rendered preview. Preview again to see your edits." : "Preview is up to date."}</p>
          </> : <div className="designer-preview-empty freelancer-preview-empty" role="status">
            {pending ? <><div className="skeleton designer-preview-skeleton" /><p>Rendering your invoice…</p></> : <>
              <div className="freelancer-empty-paper" aria-hidden="true"><FileTextIcon /></div>
              <p>Enter your invoice details, then select Preview invoice.</p>
            </>}
          </div>}
        </section>

        {preview && <section className="designer-summary freelancer-downloads" aria-labelledby="freelancer-downloads" aria-busy={publishing}>
          <h2 id="freelancer-downloads">Invoice downloads</h2>
          {preview.input !== invoice ? <p className="designer-muted">Preview your changes before generating new downloads.</p> : currentDownload ? <>
            <p className="designer-muted" role="status">Your invoice is ready to download.</p>
            <div className="freelancer-download-actions">
              <Button className="freelancer-pdf" asChild><a href={`/api/freelancer/documents/${currentDownload.id}?format=pdf`}>Download PDF</a></Button>
              <Button variant="outline" asChild><a href={`/api/freelancer/documents/${currentDownload.id}?format=tex`}>Download LaTeX</a></Button>
              <Button variant="outline" asChild><a href={`/api/freelancer/documents/${currentDownload.id}?format=zip`}>Source package</a></Button>
            </div>
            <p className="designer-muted">For Overleaf, upload the source ZIP as a project. Set the compiler to XeLaTeX and keep its image files beside <code>invoice.tex</code>.</p>
          </> : <>
            <p className="designer-muted">Generate a PDF and editable LaTeX from this preview.</p>
            {downloadError && <Callout.Root color="red" role="alert"><Callout.Text>{downloadError}</Callout.Text></Callout.Root>}
            <Button type="button" variant="outline" disabled={pending || publishing} onClick={publish}>{publishing ? "Preparing downloads…" : "Prepare downloads"}</Button>
          </>}
        </section>}

        <section className="designer-summary" aria-labelledby="freelancer-totals">
          <h2 id="freelancer-totals">Invoice totals</h2>
          <dl>
            <div><dt>Subtotal</dt><dd>{totals ? `${invoice.currency} ${totals.subtotal}` : "—"}</dd></div>
            {totals?.taxBreakdown?.map(({ label, amount }) => <div key={label}><dt>{label}</dt><dd>{invoice.currency} {amount}</dd></div>)}
            {!totals?.taxBreakdown && <div><dt>{invoice.taxLabel ?? "Tax"}</dt><dd>{totals ? `${invoice.currency} ${totals.taxes}` : "—"}</dd></div>}
            <div><dt>Grand total</dt><dd>{totals ? `${invoice.currency} ${totals.total}` : "—"}</dd></div>
            <div><dt>Balance due</dt><dd>{totals ? `${invoice.currency} ${totals.balance}` : "—"}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  </main></Theme>;
}
