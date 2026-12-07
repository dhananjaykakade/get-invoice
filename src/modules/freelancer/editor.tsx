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

type InvoicePreview = { pages: number; images: string[]; input: Invoice };

const previewMessages: Record<string, string> = {
  AUTH_REQUIRED: "Your session ended. Sign in again before previewing your invoice.",
  INVALID_INPUT: "Check the invoice details and try again.",
  INVALID_IMAGE: "Remove or replace the rejected branding image, then try again.",
  PDF_LAYOUT_UNSUPPORTED: "The invoice did not fit its layout. Shorten long text or choose another layout.",
  RATE_LIMITED: "Too many previews in a short time. Wait a minute, then try again.",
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
  const [preview, setPreview] = useState<InvoicePreview | null>(null);
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const requestPending = useRef(false);
  const parsed = invoiceSchema.safeParse(invoice);
  const totals = parsed.success ? visibleTotals(parsed.data) : undefined;

  function update(patch: Partial<Invoice> | ((current: Invoice) => Partial<Invoice>)) {
    setInvoice((current) => ({ ...current, ...(typeof patch === "function" ? patch(current) : patch) }));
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
          <AstryxButton className="freelancer-preview-action" type="submit" variant="primary" size="lg" isLoading={pending} label={pending ? "Preparing preview…" : "Preview invoice"} />
        </div>
        {error && <Callout.Root className="freelancer-editor-error" color="red" role="alert"><Callout.Text>{error}</Callout.Text></Callout.Root>}
        <InvoiceFields invoice={invoice} update={update} fail={setError} totals={totals?.lines} Input={FreelancerField} />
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

        <section className="designer-summary" aria-labelledby="freelancer-totals">
          <h2 id="freelancer-totals">Invoice totals</h2>
          <dl>
            <div><dt>Subtotal</dt><dd>{totals ? `${invoice.currency} ${totals.subtotal}` : "—"}</dd></div>
            <div><dt>Tax</dt><dd>{totals ? `${invoice.currency} ${totals.taxes}` : "—"}</dd></div>
            <div><dt>Grand total</dt><dd>{totals ? `${invoice.currency} ${totals.total}` : "—"}</dd></div>
            <div><dt>Balance due</dt><dd>{totals ? `${invoice.currency} ${totals.balance}` : "—"}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  </main></Theme>;
}
