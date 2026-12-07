"use client";

import { Button, TextArea, TextField } from "@radix-ui/themes";
import { useId, type ComponentProps, type ComponentType, type ReactNode } from "react";
import { assetNames, currencies, emptyLine, layouts, maxLines, type Invoice } from "./domain";

const layoutOptions = {
  ledger: { label: "Ledger", description: "Standard billing layout with a ruled header." },
  letterhead: { label: "Letterhead", description: "An accent rule above your company details." },
  statement: { label: "Statement", description: "Shows the balance and due date above the line items." },
  compact: { label: "Compact", description: "Tighter spacing leaves more room for long line-item lists." },
  classic: { label: "Classic", description: "Centered title with sender and client addresses side by side." },
} satisfies Record<Invoice["settings"]["layout"], { label: string; description: string }>;

type FieldProps = {
  label: string; value: string; change: (value: string) => void; type?: "text" | "date" | "email"; numeric?: boolean; multiline?: boolean;
  example?: string; hint?: string; description?: string;
};

export function Field({ label, value, change, type = "text", numeric = false, multiline = false, description }: FieldProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  return <div className="designer-field">
    <label htmlFor={id}>{label}</label>
    {multiline ? <TextArea id={id} aria-describedby={descriptionId} value={value} rows={3} onChange={(e) => change(e.target.value)} /> :
      <TextField.Root id={id} aria-describedby={descriptionId} value={value} type={type} inputMode={numeric ? "decimal" : undefined} onChange={(e) => change(e.target.value)} />}
    {description && <span className="designer-muted" id={descriptionId}>{description}</span>}
  </div>;
}

export function Section({ id, title, expanded, children }: { id?: string; title: string; expanded?: boolean; children: ReactNode }) {
  return <details id={id} className="designer-section" open={expanded}>
    <summary>{title}</summary>
    <div className="designer-fields">{children}</div>
  </details>;
}

export function InvoiceFields({ invoice, update, fail, totals, children, contactControls, taxControls, lineTaxControl, Input = Field }: {
  invoice: Invoice; update: (patch: Partial<Invoice> | ((current: Invoice) => Partial<Invoice>)) => void; fail: (message: string) => void; totals?: string[]; children?: ReactNode;
  Input?: ComponentType<ComponentProps<typeof Field>>;
  contactControls?: ReactNode;
  taxControls?: ReactNode;
  lineTaxControl?: (index: number) => ReactNode;
}) {
  const layoutHint = useId();
  function field(key: keyof Pick<Invoice, "number" | "invoiceDate" | "dueDate" | "period" | "purchaseOrder" | "terms" | "charges" | "paid" | "payment" | "bank" | "footer" | "conditions" | "signatory" | "approvedHours">, label: string, options?: Pick<FieldProps, "type" | "multiline" | "numeric" | "example" | "hint">) {
    return <Input label={label} value={invoice[key]} change={(value) => update({ [key]: value })} {...options} />;
  }

  function patchLine(index: number, key: keyof Invoice["lines"][number], value: string) {
    update({ lines: invoice.lines.map((line, position) => position === index ? { ...line, [key]: value } : line) });
  }

  async function upload(name: typeof assetNames[number], file: File | undefined) {
    if (!file) return;
    if (file.size > 240_000 || !["image/png", "image/jpeg"].includes(file.type)) {
      fail("Choose a PNG or JPEG image under 240 KB.");
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = file.type === "image/png" ? [137, 80, 78, 71, 13, 10, 26, 10] : [255, 216, 255];
    if (!signature.every((value, index) => bytes[index] === value)) {
      fail("The file does not match its image type.");
      return;
    }
    const chunks: string[] = [];
    for (let i = 0; i < bytes.length; i += 4096) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 4096)));
    const encoded = btoa(chunks.join(""));
    update((current) => ({ assets: { ...current.assets, [name]: encoded } }));
  }

  return <>
    <Section id="invoice-details" title="Invoice details" expanded>
      <div className="designer-pair designer-invoice-fields">
        {field("number", "Invoice number", { example: "INV-001" })}
        <label className="designer-field">Currency
          <select value={invoice.currency} onChange={(e) => update({ currency: e.target.value as Invoice["currency"] })}>
            {Object.keys(currencies).map((currency) => <option key={currency}>{currency}</option>)}
          </select>
        </label>
        {field("invoiceDate", "Invoice date", { type: "date", hint: "The date you issue the invoice." })}
        {field("dueDate", "Due date", { type: "date", hint: "The last day your client can pay on time." })}
        {field("period", "Billing period", { example: "1–31 January" })}
        {field("purchaseOrder", "Purchase order", { example: "PO-1042", hint: "Use the reference your client gave you, if any." })}
        {field("terms", "Payment terms", { example: "Payment due within 30 days" })}
        <div>
          <label className="designer-field">Invoice layout
            <select aria-describedby={layoutHint} value={invoice.settings.layout} onChange={(e) => update({ settings: { ...invoice.settings, layout: e.target.value as Invoice["settings"]["layout"] } })}>
              {layouts.map((layout) => <option key={layout} value={layout}>{layoutOptions[layout].label}</option>)}
            </select>
          </label>
          <p id={layoutHint} className="designer-muted">{layoutOptions[invoice.settings.layout].description}</p>
        </div>
      </div>
    </Section>
    <Section id="invoice-parties" title="Company and client" expanded>
      {contactControls}
      <Input label="Company name" example="Northline Studio" hint="Use your own name if you bill as an individual." value={invoice.company.name} change={(name) => update({ company: { ...invoice.company, name } })} />
      <Input label="Business address" example="12 Market Lane, Apt 4, Portland, OR 97201" value={invoice.company.address} multiline change={(address) => update({ company: { ...invoice.company, address } })} />
      <div className="designer-pair">
        {([ ["email", "Company email", "hello@northline.example"], ["phone", "Phone", "+1 202-555-0142"], ["website", "Website", "northline.example"] ] as const).map(([key, label, example]) =>
          <Input key={key} label={label} example={example} value={invoice.company[key]} change={(value) => update({ company: { ...invoice.company, [key]: value } })} />)}
        <Input label="Company tax ID" hint="Your tax registration number, if applicable." value={invoice.company.taxId} change={(value) => update({ company: { ...invoice.company, taxId: value } })} />
      </div>
      {children}
      <Input label="Client name" example="Meridian Design" value={invoice.client.name} change={(name) => update({ client: { ...invoice.client, name } })} />
      <Input label="Billing address" example="45 River Road, Suite 200, Portland, OR 97204" value={invoice.client.address} multiline change={(address) => update({ client: { ...invoice.client, address } })} />
      <div className="designer-pair">
        <Input label="Client email" example="accounts@meridian.example" value={invoice.client.email} change={(email) => update({ client: { ...invoice.client, email } })} />
        <Input label="Client tax ID" hint="Your client's tax registration number, if required." value={invoice.client.taxId} change={(taxId) => update({ client: { ...invoice.client, taxId } })} />
      </div>
    </Section>
    <Section id="invoice-items" title="Line items and tax" expanded>
      {taxControls}
      {invoice.lines.map((line, index) => <fieldset className="designer-line" key={index}>
        <legend>Line {index + 1}</legend>
        <Input label="Description" example="Homepage design and two rounds of revisions" value={line.description} multiline change={(value) => patchLine(index, "description", value)} />
        <div className="designer-pair">
          {([ ["quantity", "Quantity"], ["unit", "Unit", "What you bill by, such as hour or project."], ["unitPrice", "Unit price", "Your rate for one unit, before any tax or discount."], ["discount", "Discount %"] ] as const).map(([key, label, hint]) =>
            <Input key={key} label={label} hint={hint} numeric={key !== "unit"} value={line[key]} change={(value) => patchLine(index, key, value)} />)}
          {lineTaxControl ? lineTaxControl(index) : <Input label="Tax %" numeric value={line.tax} change={(value) => patchLine(index, "tax", value)} />}
          <div className="designer-line-total"><span>Line total</span><strong>{totals?.[index] ? `${invoice.currency} ${totals[index]}` : "—"}</strong></div>
        </div>
        {invoice.lines.length > 1 && <Button type="button" variant="ghost" color="red" onClick={() => update({ lines: invoice.lines.filter((_, i) => i !== index) })}>Remove line {index + 1}</Button>}
      </fieldset>)}
      <Button type="button" variant="outline" disabled={invoice.lines.length >= maxLines} onClick={() => update({ lines: [...invoice.lines, emptyLine] })}>Add line item</Button>
      <div className="designer-pair">
        {field("charges", "Additional charges", { numeric: true, hint: "Extra fees such as shipping." })}
        {field("paid", "Amount paid", { numeric: true, hint: "Money you have already received, such as a deposit." })}
      </div>
    </Section>
    <Section title="Branding and authorization">
      <label className="designer-field">Typography<select value={invoice.settings.font} onChange={(e) => update({ settings: { ...invoice.settings, font: e.target.value as Invoice["settings"]["font"] } })}>
        <option value="sans">Noto Sans</option><option value="serif">Noto Serif</option>
      </select></label>
      <div className="designer-pair">
        {([ ["primary", "Primary color"], ["secondary", "Secondary color"] ] as const).map(([key, label]) => <label key={key} className="designer-field">{label}
          <input type="color" value={invoice.settings[key]} onChange={(e) => update({ settings: { ...invoice.settings, [key]: e.target.value } })} />
        </label>)}
      </div>
      <p className="designer-muted">PNG or JPEG, up to 240 KB each.</p>
      {([ ["logo", "Company logo"], ["signature", "Signature image"], ["stamp", "Company stamp"] ] as const).map(([key, label]) => <div key={key} className="designer-file">
        <label className="designer-field">{label}<input type="file" accept="image/png,image/jpeg" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void upload(key, file).catch(() => fail("The image could not be read.")); }} /></label>
        {invoice.assets[key] && <Button type="button" variant="outline" color="gray" onClick={() => update({ assets: { ...invoice.assets, [key]: undefined } })}>Remove {label.toLowerCase()}</Button>}
      </div>)}
      {field("signatory", "Authorized signatory", { example: "Alex Rivera" })}
    </Section>
    <Section title="Payment and footer">
      {field("payment", "Payment instructions", { multiline: true, example: "Pay by bank transfer. Use the invoice number as the reference." })}
      {field("bank", "Bank account information", { multiline: true, hint: "Provide the account holder, bank name and transfer details needed for payment." })}
      {field("footer", "Footer notes", { multiline: true, example: "Thank you for working with us." })}
      {field("conditions", "Terms and conditions", { multiline: true, example: "The project fee includes two revision rounds." })}
    </Section>
  </>;
}
