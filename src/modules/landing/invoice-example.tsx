"use client";

import { CheckIcon, FileTextIcon } from "@radix-ui/react-icons";
import { Tabs } from "@radix-ui/themes";
import { newInvoice, visibleTotals } from "../invoices/domain";

const initial = newInvoice("2026-12-07");
const sample = {
  ...initial,
  number: "INV-0042",
  dueDate: "2026-12-21",
  company: { ...initial.company, name: "Fieldwork Studio" },
  client: { ...initial.client, name: "Northline Goods" },
  lines: [
    { ...initial.lines[0], description: "Brand identity", quantity: "1", unitPrice: "1850.00" },
    { ...initial.lines[0], description: "Design consultation", quantity: "4", unitPrice: "150.00" },
    { ...initial.lines[0], description: "Asset handoff", quantity: "1", unitPrice: "250.00" },
  ],
};
const totals = visibleTotals(sample);

export function InvoiceExample() {
  return <section id="invoice-example" className="landing-example" aria-labelledby="example-title">
    <div className="landing-example-header">
      <h2 id="example-title"><FileTextIcon aria-hidden="true" /> Example invoice</h2>
      <span>{sample.number}</span>
    </div>
    <Tabs.Root className="landing-example-tabs" defaultValue="preview">
      <Tabs.List aria-label="Example invoice steps" className="landing-tabs-list">
        <Tabs.Trigger className="landing-tab" value="details">Details</Tabs.Trigger>
        <Tabs.Trigger className="landing-tab" value="layout">Layout</Tabs.Trigger>
        <Tabs.Trigger className="landing-tab" value="preview">Preview</Tabs.Trigger>
      </Tabs.List>

      <Tabs.Content value="details" className="landing-example-panel">
        <div className="landing-paper landing-example-details">
          <h3>Invoice details</h3>
          <dl className="landing-details-grid">
            <div><dt>From</dt><dd>{sample.company.name}</dd></div>
            <div><dt>Bill to</dt><dd>{sample.client.name}</dd></div>
            <div><dt>Invoice number</dt><dd>{sample.number}</dd></div>
            <div><dt>Due date</dt><dd>Dec 21, 2026</dd></div>
          </dl>
          <h4>Line items</h4>
          <ul className="landing-detail-lines">{sample.lines.map((line) => <li key={line.description}><span>{line.description}</span><span>{line.quantity} × ${line.unitPrice}</span></li>)}</ul>
        </div>
      </Tabs.Content>

      <Tabs.Content value="layout" className="landing-example-panel">
        <div className="landing-paper landing-example-details">
          <h3>Invoice layout</h3>
          <div className="landing-layout-example" aria-hidden="true"><i /><i /><i /><i /></div>
          <p className="landing-layout-name"><CheckIcon aria-hidden="true" /> Ledger</p>
          <p className="landing-layout-caption">A ruled header and an aligned totals column make the balance easy to find.</p>
          <p className="landing-style-details"><span aria-hidden="true" /> Teal accent <span>Noto Sans</span></p>
        </div>
      </Tabs.Content>

      <Tabs.Content value="preview" className="landing-example-panel">
        <div className="landing-paper landing-invoice-paper">
          <div className="landing-paper-header"><div><p className="landing-invoice-from">{sample.company.name}</p><p className="landing-paper-muted">Design services</p></div><div><h3>Invoice</h3><p className="landing-paper-number">{sample.number}</p></div></div>
          <dl className="landing-paper-address">
            <div><dt>Bill to</dt><dd>{sample.client.name}</dd></div>
            <div><dt>Due date</dt><dd>Dec 21, 2026</dd></div>
          </dl>
          <table className="landing-invoice-lines">
            <caption className="sr-only">Example invoice line items in US dollars</caption>
            <thead><tr><th scope="col">Description</th><th scope="col">Qty</th><th scope="col">Amount</th></tr></thead>
            <tbody>{sample.lines.map((line, index) => <tr key={line.description}><th scope="row">{line.description}</th><td>{line.quantity}</td><td>${totals.lines[index]}</td></tr>)}</tbody>
          </table>
          <dl className="landing-invoice-total"><dt>Balance due</dt><dd><span>{sample.currency}</span> ${totals.balance}</dd></dl>
        </div>
      </Tabs.Content>
    </Tabs.Root>
  </section>;
}
