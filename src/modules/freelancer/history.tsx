"use client";

import { ChevronDownIcon, DownloadIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { Button, DropdownMenu, TextField } from "@radix-ui/themes";
import Link from "next/link";
import { useRef, useState } from "react";
import type { FreelancerInvoiceSummary } from "../invoices/documents";
import { FreelancerNavigation } from "./navigation";

const invoiceDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const savedDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" });

export function InvoiceHistory({ invoices }: { invoices: FreelancerInvoiceSummary[] }) {
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  const query = search.trim().toLowerCase();
  const matches = invoices.filter(({ number, client }) =>
    number.toLowerCase().includes(query) || client.toLowerCase().includes(query));

  return <main className="freelancer-editor freelancer-history">
    <FreelancerNavigation current="history" />
    <div className="freelancer-editor-heading">
      <div>
        <h1>Invoice history</h1>
        <p className="form-intro">Find an invoice by number or client and download the original files.</p>
      </div>
    </div>

    {invoices.length === 0 ? <section className="freelancer-history-empty" aria-labelledby="history-empty-title">
      <h2 id="history-empty-title">No saved invoices yet</h2>
      <p>Prepare downloads from the invoice preview to save your first invoice here.</p>
      <Link href="/freelancer/create" prefetch={false} className="button-primary">Create your first invoice</Link>
    </section> : <section className="freelancer-history-ledger" aria-label="Saved invoices">
      <div className="freelancer-history-toolbar">
        <label className="designer-field">
          Search invoices
          <TextField.Root ref={searchInput} type="search" placeholder="Invoice number or client" value={search} onChange={(event) => setSearch(event.target.value)} maxLength={160}>
            <TextField.Slot><MagnifyingGlassIcon aria-hidden="true" /></TextField.Slot>
          </TextField.Root>
        </label>
        <p role="status" className="freelancer-history-count">{matches.length} {matches.length === 1 ? "invoice" : "invoices"}</p>
      </div>
      {matches.length === 0 ? <div className="freelancer-history-empty">
        <h2>No matching invoices</h2>
        <p>Try another invoice number or client name.</p>
        <Button type="button" variant="outline" onClick={() => { setSearch(""); searchInput.current?.focus(); }}>Clear search</Button>
      </div> : <table className="freelancer-history-table" aria-label="Invoice history results">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col" className="freelancer-history-date">Invoice date</th>
            <th scope="col" className="freelancer-history-amount">Total</th>
            <th scope="col" className="freelancer-history-files">Downloads</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((invoice) => {
            const date = invoiceDate.format(new Date(invoice.invoiceDate));
            const saved = savedDate.format(new Date(invoice.savedAt));
            const amount = `${invoice.currency} ${invoice.total}`;
            const download = `/api/freelancer/documents/${invoice.id}`;
            return <tr key={invoice.id}>
              <th scope="row">
                <strong>{invoice.number}</strong>
                <span>{invoice.client}</span>
                <span className="freelancer-history-mobile-date">Issued <time dateTime={invoice.invoiceDate}>{date}</time></span>
                <span className="freelancer-history-mobile-date" title="Saved time in UTC">Saved <time dateTime={invoice.savedAt}>{saved}</time></span>
                <span className="freelancer-history-mobile-amount">{amount}</span>
              </th>
              <td className="freelancer-history-date">
                <time dateTime={invoice.invoiceDate}>{date}</time>
                <span className="freelancer-history-saved" title="Saved time in UTC">Saved <time dateTime={invoice.savedAt}>{saved}</time></span>
              </td>
              <td className="freelancer-history-amount">{amount}</td>
              <td>
                <div className="freelancer-history-actions">
                  <Button asChild variant="outline"><a href={`${download}?format=pdf`}><DownloadIcon aria-hidden="true" />PDF</a></Button>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      <Button type="button" variant="ghost" aria-label={`More formats for ${invoice.number}`}>More formats <ChevronDownIcon aria-hidden="true" /></Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      <DropdownMenu.Item asChild><a href={`${download}?format=tex`}>Editable LaTeX</a></DropdownMenu.Item>
                      <DropdownMenu.Item asChild><a href={`${download}?format=zip`}>Source package</a></DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </div>
              </td>
            </tr>;
          })}
        </tbody>
      </table>}
    </section>}
  </main>;
}
