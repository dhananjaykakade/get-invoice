"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { formatUsd, invoiceStatus, matchesQuery, sampleInvoices, statusLabels, type Finding, type InvoiceStatus } from "./sample-invoices";

const filters = ["all", "blocked", "warning", "ready"] as const;
const findingLabels = { blocker: "Blocker", warning: "Warning", passed: "Passed" } as const;
const queue = sampleInvoices.map((invoice) => ({ ...invoice, status: invoiceStatus(invoice) }));

function setReview(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("invoice", id);
  else url.searchParams.delete("invoice");
  window.history.replaceState(null, "", url);
}

function Status({ status }: { status: InvoiceStatus }) {
  return <span className={`review-status review-${status}`}>{status === "warning" ? "Has warnings" : statusLabels[status]}</span>;
}

function FindingRow({ finding }: { finding: Finding }) {
  return (
    <li className="finding-row">
      <div className="finding-heading">
        <h4>{finding.title}</h4>
        <span className={`review-status finding-${finding.severity}`}>{findingLabels[finding.severity]}</span>
      </div>
      <p>{finding.explanation}</p>
      <dl className="finding-values">
        <div><dt>Expected</dt><dd>{finding.expected}</dd></div>
        <div><dt>Actual</dt><dd>{finding.actual}</dd></div>
      </dl>
    </li>
  );
}

export function InvoiceQueue() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("all");
  const input = useRef<HTMLInputElement>(null);
  const sheet = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const requested = useSearchParams().get("invoice");
  const selected = queue.find(({ id }) => id === requested);
  const filtered = queue.filter((invoice) =>
    (filter === "all" || invoice.status === filter) &&
    matchesQuery(`${invoice.id} ${invoice.client} ${invoice.description}`, query),
  );

  useEffect(() => {
    if (selected && !sheet.current?.open) {
      sheet.current?.showModal();
      closeButton.current?.focus();
    } else if (!selected && sheet.current?.open) {
      sheet.current.close();
    }
  }, [selected]);

  function resetFilters() {
    setQuery("");
    setFilter("all");
    input.current?.focus();
  }

  return (
    <>
      <div className="workspace-page-heading">
        <div>
          <h1>Invoice reviews</h1>
          <p>Check billed hours and supporting documents before you submit.</p>
        </div>
        <button className="button-primary" type="button" onClick={() => setReview(queue[0].id)}>Open sample review</button>
      </div>
      <p className="sample-notice"><strong>Sample data</strong><span>Explore the review workflow with example invoices.</span></p>
      <section className="queue" aria-labelledby="queue-heading">
        <div className="queue-toolbar">
          <h2 id="queue-heading">Review queue</h2>
          <div className="queue-search">
            <span className="search-glyph" aria-hidden="true" />
            <input className="workspace-input" type="search" ref={input} aria-label="Search invoices"
              placeholder="Search invoice or client" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        <div className="queue-filters" role="group" aria-label="Filter by review status">
          {filters.map((key) => (
            <button type="button" key={key} aria-pressed={key === filter} onClick={() => setFilter(key)}>
              {key === "all" ? "All invoices" : statusLabels[key]}
              <span className="tabular">{queue.filter(({ status }) => key === "all" || key === status).length}</span>
            </button>
          ))}
        </div>
        {filtered.length ? (
          <table className="invoice-table" aria-labelledby="queue-heading">
            <thead><tr><th scope="col">Invoice</th><th scope="col" className="wide-column">Billing period</th><th scope="col" className="wide-column total">Total (USD)</th><th scope="col">Status</th></tr></thead>
            <tbody>
              {filtered.map(({ id, client, description, period, totalCents, status }) => (
                <tr key={id}>
                  <th scope="row">
                    <button className="invoice-link" type="button" aria-label={`Review ${id} for ${client}`} onClick={() => setReview(id)}>
                      <span>{client}</span><small>{id}<span className="row-description"> · {description}</span></small>
                    </button>
                    <span className="compact-total tabular">{formatUsd(totalCents)} USD</span>
                  </th>
                  <td className="wide-column">{period}</td>
                  <td className="wide-column total tabular">{formatUsd(totalCents)}</td>
                  <td><Status status={status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="queue-empty">
            <h3>No matching invoices</h3><p>Try a different search or clear the filters.</p>
            <button type="button" className="button-secondary" onClick={resetFilters}>Clear filters</button>
          </div>
        )}
        <p className="queue-count tabular" role="status">{filtered.length} of {queue.length} sample invoices</p>
      </section>

      <dialog ref={sheet} className="workspace-dialog invoice-sheet" aria-labelledby="invoice-title"
        onClose={() => { if (selected) setReview(null); }}
        onClick={(event) => { if (event.target === event.currentTarget) sheet.current?.close(); }}>
        {selected && (
          <div className="sheet-body">
            <div className="dialog-heading">
              <p className="sheet-eyebrow">Sample invoice · {selected.id}</p>
              <button className="button-secondary" type="button" ref={closeButton} onClick={() => sheet.current?.close()}>Close</button>
            </div>
            <h2 id="invoice-title">{selected.client}</h2>
            <p className="sheet-description">{selected.description}</p>
            <dl className="sheet-meta">
              <div><dt>Billing period</dt><dd>{selected.period}</dd></div>
              <div><dt>Total (USD)</dt><dd className="tabular">{formatUsd(selected.totalCents)}</dd></div>
              <div><dt>Status</dt><dd><Status status={selected.status} /></dd></div>
            </dl>
            <h3 className="findings-title">Compliance checks</h3>
            <ul className="findings-list">{selected.findings.map((finding) => <FindingRow key={finding.title} finding={finding} />)}</ul>
          </div>
        )}
      </dialog>
    </>
  );
}
