"use client";

import { ChevronDownIcon, DownloadIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { Badge, Button, Callout, DropdownMenu, TextField } from "@radix-ui/themes";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { FreelancerInvoiceSummary } from "../invoices/documents";
import { FreelancerNavigation } from "./navigation";
import { invoicePaymentStatus, type PaymentState, type PaymentStatus } from "./payment-status";
import { ReminderDialog } from "./reminder-dialog";

const invoiceDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
const savedDate = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" });

const paymentColors = { Paid: "green", Unpaid: "gray", Overdue: "red" } as const;
type PaymentFilter = "All" | PaymentStatus;

export function InvoiceHistory({ invoices, today }: { invoices: FreelancerInvoiceSummary[]; today: string }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PaymentFilter>("All");
  const [payments, setPayments] = useState<Record<string, PaymentState>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const filterInput = useRef<HTMLSelectElement>(null);
  const requestPending = useRef(false);
  const query = search.trim().toLowerCase();
  const matches = invoices.map((invoice) => {
    const local = payments[invoice.id];
    const payment = local && local.version > invoice.payment.version ? local : invoice.payment;
    return { ...invoice, payment, status: invoicePaymentStatus(payment.paid, invoice.dueDate, today) };
  }).filter(({ number, client, status }) =>
    (number.toLowerCase().includes(query) || client.toLowerCase().includes(query)) &&
    (filter === "All" || filter === status || (filter === "Unpaid" && status === "Overdue")));

  async function updatePayment(invoice: FreelancerInvoiceSummary, button: HTMLButtonElement) {
    if (requestPending.current) return;
    requestPending.current = true;
    setPending(invoice.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/freelancer/documents/${invoice.id}/payment`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paid: !invoice.payment.paid, expectedVersion: invoice.payment.version }),
      });
      const result = await response.json();
      if (!response.ok) {
        if (result.error?.code === "PAYMENT_CHANGED") {
          setFeedback({ message: "Payment status changed in another session. The list is refreshing.", error: true });
          router.refresh();
        } else {
          setFeedback({ message: result.error?.code === "AUTH_REQUIRED"
            ? "Your session ended. Sign in again to update payment status."
            : "Payment status could not be updated. Try again.", error: true });
        }
        return;
      }
      const { paid, version }: PaymentState = result;
      if (filter !== "All" && document.activeElement === button) filterInput.current?.focus();
      setPayments((current) => ({ ...current, [invoice.id]: { paid, version } }));
      setFeedback({ message: paid ? "Invoice marked paid." : "Invoice marked unpaid.", error: false });
    } catch {
      setFeedback({ message: "Payment status could not be updated. Try again.", error: true });
    } finally {
      requestPending.current = false;
      setPending(null);
    }
  }

  return <main className="freelancer-editor freelancer-history">
    <FreelancerNavigation current="history" />
    <div className="freelancer-editor-heading">
      <div>
        <h1>Invoice history</h1>
        <p className="form-intro">Find invoices, track payment status and download the original files.</p>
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
        <label className="designer-field freelancer-history-filter">
          Payment status
          <select ref={filterInput} value={filter} onChange={(event) => setFilter(event.target.value as PaymentFilter)}>
            <option value="All">All statuses</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Overdue">Overdue</option>
            <option value="Paid">Paid</option>
          </select>
        </label>
        <p role="status" className="freelancer-history-count">{matches.length} {matches.length === 1 ? "invoice" : "invoices"}</p>
      </div>
      {feedback && <Callout.Root className="freelancer-payment-feedback" color={feedback.error ? "red" : "green"} role={feedback.error ? "alert" : "status"}>
        <Callout.Text>{feedback.message}</Callout.Text>
      </Callout.Root>}
      {matches.length === 0 ? <div className="freelancer-history-empty">
        <h2>No matching invoices</h2>
        <p>Try a different search or payment status.</p>
        <Button type="button" variant="outline" onClick={() => { setSearch(""); setFilter("All"); searchInput.current?.focus(); }}>
          {filter === "All" ? "Clear search" : "Clear filters"}
        </Button>
      </div> : <table className="freelancer-history-table" aria-label="Invoice history results">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col" className="freelancer-history-date">Due date</th>
            <th scope="col" className="freelancer-history-amount">Total</th>
            <th scope="col" className="freelancer-history-files">Downloads</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((invoice) => {
            const date = invoiceDate.format(new Date(invoice.invoiceDate));
            const due = invoiceDate.format(new Date(invoice.dueDate));
            const saved = savedDate.format(new Date(invoice.savedAt));
            const amount = `${invoice.currency} ${invoice.total}`;
            const download = `/api/freelancer/documents/${invoice.id}`;
            return <tr key={invoice.id}>
              <th scope="row">
                <strong>{invoice.number}</strong>
                <span>{invoice.client}</span>
                <div className="freelancer-history-payment">
                  <Badge color={paymentColors[invoice.status]}>{invoice.status}</Badge>
                  {!invoice.noBalance && <Button type="button" variant="ghost" aria-disabled={pending !== null}
                    onClick={(event) => void updatePayment(invoice, event.currentTarget)}>
                    {pending === invoice.id ? "Saving…" : invoice.payment.paid ? "Mark unpaid" : "Mark paid"}
                  </Button>}
                  {!invoice.payment.paid && <ReminderDialog id={invoice.id} number={invoice.number}
                    onSent={() => setFeedback({ message: "Reminder sent.", error: false })} />}
                </div>
                <span className="freelancer-history-mobile-date">Due <time dateTime={invoice.dueDate}>{due}</time></span>
                <span className="freelancer-history-mobile-date">Issued <time dateTime={invoice.invoiceDate}>{date}</time></span>
                <span className="freelancer-history-mobile-date" title="Saved time in UTC">Saved <time dateTime={invoice.savedAt}>{saved}</time></span>
                <span className="freelancer-history-mobile-amount">{amount}</span>
              </th>
              <td className="freelancer-history-date">
                <time dateTime={invoice.dueDate}>{due}</time>
                <span className="freelancer-history-saved">Issued <time dateTime={invoice.invoiceDate}>{date}</time></span>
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
