export const statusLabels = { blocked: "Blocked", warning: "Warnings", ready: "Ready" } as const;
export type InvoiceStatus = keyof typeof statusLabels;

export type Finding = {
  title: string;
  severity: "blocker" | "warning" | "passed";
  expected: string;
  actual: string;
  explanation: string;
};

type SampleInvoice = {
  id: string;
  client: string;
  description: string;
  period: string;
  totalCents: bigint;
  findings: readonly Finding[];
};

const signedTimesheet: Finding = {
  title: "Signed timesheet",
  severity: "passed",
  expected: "Signed by the client",
  actual: "Client signature present",
  explanation: "The timesheet includes the client's approval for this billing period.",
};

export const sampleInvoices: readonly SampleInvoice[] = [
  {
    id: "INV-1048", client: "Northstar Studio", description: "Product design retainer", period: "Nov 2026", totalCents: 1_920_000n,
    findings: [
      { title: "Billed hours exceed approved time", severity: "blocker", expected: "152.00 h", actual: "160.00 h", explanation: "The invoice bills 8.00 h more than the signed timesheet approves. Reconcile the hours before sending." },
      { title: "Optional evidence missing", severity: "warning", expected: "Weekly delivery summary", actual: "No summary attached", explanation: "The client recommends this summary for faster review. It does not block submission." },
      signedTimesheet,
    ],
  },
  {
    id: "INV-1047", client: "Fieldwork Design", description: "Implementation support", period: "Nov 2026", totalCents: 1_155_000n,
    findings: [
      { title: "Purchase order missing", severity: "blocker", expected: "Client-issued PO number", actual: "No PO number entered", explanation: "This client requires a purchase order reference on the invoice before submission." },
      signedTimesheet,
    ],
  },
  {
    id: "INV-1046", client: "Meridian Works", description: "Platform maintenance", period: "Nov 2026", totalCents: 864_000n,
    findings: [
      { title: "Optional evidence missing", severity: "warning", expected: "Work summary", actual: "No summary attached", explanation: "Attach a summary if available. The sample client allows submission without it." },
      signedTimesheet,
    ],
  },
  { id: "INV-1045", client: "Alder & Co.", description: "Engineering retainer", period: "Oct 2026", totalCents: 1_480_000n, findings: [signedTimesheet] },
  { id: "INV-1044", client: "Bridgeway Systems", description: "Reporting and support", period: "Oct 2026", totalCents: 672_000n, findings: [signedTimesheet] },
];

export function invoiceStatus(invoice: SampleInvoice): InvoiceStatus {
  if (invoice.findings.some(({ severity }) => severity === "blocker")) return "blocked";
  return invoice.findings.some(({ severity }) => severity === "warning") ? "warning" : "ready";
}

export function formatUsd(cents: bigint) {
  const dollars = new Intl.NumberFormat("en-US").format(cents / 100n);
  return `$${dollars}.${String(cents % 100n).padStart(2, "0")}`;
}

export function matchesQuery(text: string, query: string) {
  const value = text.toLowerCase();
  return query.toLowerCase().trim().split(/\s+/).every((term) => value.includes(term));
}
