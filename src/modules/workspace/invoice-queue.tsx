"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Callout, Table, TextField } from "@radix-ui/themes";
import { ExclamationTriangleIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { formatUsd, invoiceStatus, matchesQuery, sampleInvoices, statusLabels, type Finding, type InvoiceStatus } from "./sample-invoices";

const filters = ["all", "blocked", "warning", "ready"] as const;
const findingLabels = { blocker: "Blocker", warning: "Warning", passed: "Passed" } as const;
const findingOrder = { blocker: 0, warning: 1, passed: 2 } as const;
const findingColors = { blocker: "red", warning: "amber", passed: "teal" } as const;
const statusColors = { blocked: "red", warning: "amber", ready: "teal" } as const;
const queue = sampleInvoices.map((invoice) => ({
  ...invoice,
  status: invoiceStatus(invoice),
  findings: [...invoice.findings].sort((first, second) => findingOrder[first.severity] - findingOrder[second.severity]),
}));
const statusCounts = {
  all: queue.length,
  blocked: queue.filter(({ status }) => status === "blocked").length,
  warning: queue.filter(({ status }) => status === "warning").length,
  ready: queue.filter(({ status }) => status === "ready").length,
};
const firstBlocker = queue.find(({ status }) => status === "blocked");

function setReview(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("invoice", id);
  else url.searchParams.delete("invoice");
  window.history.replaceState(null, "", url);
}

function Status({ status }: { status: InvoiceStatus }) {
  return <Badge size="2" variant="soft" color={statusColors[status]}>{status === "warning" ? "Has warnings" : statusLabels[status]}</Badge>;
}

function FindingRow({ finding }: { finding: Finding }) {
  return (
    <li className="finding-row" data-severity={finding.severity}>
      <div className="finding-heading">
        <h4>{finding.title}</h4>
        <Badge size="2" variant="soft" color={findingColors[finding.severity]}>{findingLabels[finding.severity]}</Badge>
      </div>
      <dl className="finding-values">
        <div><dt>Expected</dt><dd>{finding.expected}</dd></div>
        <div><dt>Actual</dt><dd>{finding.actual}</dd></div>
      </dl>
      <p>{finding.explanation}</p>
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
      <header className="workspace-page-heading review-page-heading">
        <div className="review-title">
          <h1>Invoice reviews</h1>
          <Badge size="2" variant="outline" color="gray">Sample data</Badge>
        </div>
        <p>Check billed hours and supporting documents before submission.</p>
      </header>

      {firstBlocker && (
        <section className="review-priority" aria-labelledby="review-priority-title">
          <div>
            <h2 id="review-priority-title">{statusCounts.blocked} {statusCounts.blocked === 1 ? "invoice is" : "invoices are"} blocked</h2>
            <p>Resolve blocking checks before sending these invoices.</p>
          </div>
          <Button className="workspace-primary" size="3" type="button" onClick={() => setReview(firstBlocker.id)}>Review first blocker</Button>
        </section>
      )}

      {requested !== null && !selected && (
        <div className="review-link-error">
          <Callout.Root color="amber" role="alert">
            <Callout.Icon><ExclamationTriangleIcon aria-hidden="true" /></Callout.Icon>
            <Callout.Text>This invoice link is unavailable. Choose an invoice from the queue.</Callout.Text>
          </Callout.Root>
          <Button size="3" color="gray" variant="outline" type="button" onClick={() => { setReview(null); input.current?.focus(); }}>Dismiss</Button>
        </div>
      )}

      <section className="queue" aria-labelledby="queue-heading">
        <div className="queue-toolbar">
          <div className="queue-title">
            <h2 id="queue-heading">Review queue</h2>
            <p className="queue-count tabular" role="status">{filtered.length} of {queue.length} sample invoices</p>
          </div>
          <TextField.Root size="3" className="queue-search" type="search" ref={input} aria-label="Search invoices"
            placeholder="Search invoice or client" value={query} onChange={(event) => setQuery(event.target.value)}>
            <TextField.Slot><MagnifyingGlassIcon aria-hidden="true" /></TextField.Slot>
          </TextField.Root>
        </div>
        <div className="queue-filters" role="group" aria-label="Filter by review status">
          {filters.map((key) => (
            <button type="button" key={key} aria-pressed={key === filter} onClick={() => setFilter(key)}>
              {key === "all" ? "All invoices" : statusLabels[key]}
              <span className="tabular">{statusCounts[key]}</span>
            </button>
          ))}
        </div>
        {filtered.length ? (
          <Table.Root className="invoice-table" variant="ghost">
            <caption className="sr-only">Sample invoices</caption>
            <Table.Header>
              <Table.Row>
                <Table.ColumnHeaderCell className="invoice-heading">Invoice</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell className="wide-column">Billing period</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell className="wide-column total">Total (USD)</Table.ColumnHeaderCell>
                <Table.ColumnHeaderCell className="readiness-heading">Readiness</Table.ColumnHeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {filtered.map(({ id, client, description, period, totalCents, status, findings }) => (
                <Table.Row key={id}>
                  <Table.RowHeaderCell scope="row">
                    <button className="invoice-link" type="button" aria-label={`Review ${id} for ${client}`} onClick={() => setReview(id)}>
                      <span>{client}</span><small>{id}<span className="row-description"> · {description}</span></small>
                    </button>
                    <span className="compact-total tabular">{formatUsd(totalCents)} USD</span>
                  </Table.RowHeaderCell>
                  <Table.Cell className="wide-column">{period}</Table.Cell>
                  <Table.Cell className="wide-column total tabular">{formatUsd(totalCents)}</Table.Cell>
                  <Table.Cell>
                    <div className="readiness-cell">
                      <Status status={status} />
                      <span className="readiness-reason">{status === "ready" ? "All checks passed" : findings[0]?.title}</span>
                    </div>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        ) : (
          <div className="queue-empty">
            <h3>No matching invoices</h3><p>Try a different search or clear the filters.</p>
            <button type="button" className="button-secondary" onClick={resetFilters}>Clear filters</button>
          </div>
        )}
      </section>

      <dialog ref={sheet} className="workspace-dialog invoice-sheet" aria-labelledby="invoice-title"
        onClose={() => { if (selected) setReview(null); }}
        onClick={(event) => { if (event.target === event.currentTarget) sheet.current?.close(); }}>
        {selected && (
          <>
            <div className="dialog-heading sheet-toolbar">
              <p className="sheet-eyebrow"><strong>{selected.id}</strong><span>Sample invoice</span></p>
              <Button size="3" color="gray" variant="outline" type="button" ref={closeButton} onClick={() => sheet.current?.close()}>Close</Button>
            </div>
            <div className="sheet-body">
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
          </>
        )}
      </dialog>
    </>
  );
}
