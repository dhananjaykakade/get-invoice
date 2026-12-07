import { z } from "zod";

export const currencies = { USD: 2, EUR: 2, GBP: 2, INR: 2, CAD: 2, AUD: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof currencies;
export const layouts = ["ledger", "letterhead", "statement", "compact", "classic"] as const;
export const fonts = ["sans", "serif"] as const;
export const assetNames = ["logo", "signature", "stamp"] as const;
export const maxLines = 64;

const text = (max: number) => z.string().trim().max(max).regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]*$/u, "Remove unsupported control characters.");
const requiredText = (max: number) => text(max).min(1, "This field is required.");
const email = text(120).refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value), "Enter a valid email address.");
const date = z.iso.date();
const color = z.string().regex(/^#[0-9a-f]{6}$/i, "Choose a six-digit hex color.").transform((value) => value.toUpperCase());
const decimal = (digits: number) => z.string().regex(new RegExp(digits ? `^\\d{1,9}(?:\\.\\d{1,${digits}})?$` : "^\\d{1,9}$"), { error: "Enter a nonnegative decimal with the supported precision.", abort: true });
export const percent = decimal(2).refine((value) => scaled(value, 2) <= 10_000n, "Enter a percentage from 0 to 100.");
export const invoiceTaxLabels = ["GST", "VAT", "HST", "GST/HST", "Sales tax", "Consumption tax", "Tax"] as const;
export const lineTaxTreatments = [...invoiceTaxLabels, "IGST", "CGST + SGST", "CGST + UTGST"] as const;
export type LineTaxTreatment = typeof lineTaxTreatments[number];
const asset = z.string().max(320_000).regex(/^[A-Za-z0-9+/]*={0,2}$/).optional();

export const settingsSchema = z.strictObject({
  layout: z.enum(layouts), font: z.enum(fonts), primary: color, secondary: color,
});
export const companySchema = z.strictObject({
  name: requiredText(160), address: text(420), email, phone: text(70), website: text(150), taxId: text(100),
});
export const clientSchema = z.strictObject({ name: requiredText(160), address: text(420), email, taxId: text(100) });
const lineSchema = z.strictObject({
  description: requiredText(420), quantity: decimal(3).refine((value) => scaled(value, 3) > 0n, "Quantity must be greater than zero."),
  unit: text(20), unitPrice: decimal(3), tax: percent, discount: percent,
  taxTreatment: z.enum(lineTaxTreatments).optional(),
});

export const invoiceSchema = z.strictObject({
  company: companySchema, client: clientSchema, settings: settingsSchema,
  number: requiredText(48).regex(/^[\p{L}\p{N}][\p{L}\p{N} ._/-]*$/u, "Use letters, numbers or . _ / - in the invoice number."),
  invoiceDate: date, dueDate: date, period: text(80), purchaseOrder: text(100),
  currency: z.enum(["USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY", "KWD"]),
  terms: text(220), lines: z.array(lineSchema).min(1).max(maxLines),
  taxLabel: z.enum(invoiceTaxLabels).optional(),
  charges: decimal(3), paid: decimal(3),
  payment: text(700), bank: text(420), footer: text(500), conditions: text(700), signatory: text(120),
  assets: z.strictObject({ logo: asset, signature: asset, stamp: asset }),
  approvedHours: z.union([z.literal(""), decimal(3)]),
  evidence: z.array(text(80)).max(8), clientId: z.uuid().transform((id) => id.toLowerCase()).optional(),
}).check((context) => {
  if (context.issues.length) return;
  const invoice = context.value;
  const precision = currencies[invoice.currency];
  const price = decimal(precision);
  function issue(path: PropertyKey[], message: string) {
    context.issues.push({ code: "custom", input: invoice, path, message });
  }
  if (invoice.dueDate < invoice.invoiceDate) issue(["dueDate"], "Due date must be on or after the invoice date.");
  for (const key of ["charges", "paid"] as const) {
    if (!price.safeParse(invoice[key]).success) issue([key], `${invoice.currency} supports ${precision} fractional digits.`);
  }
  invoice.lines.forEach((line, index) => {
    if (!price.safeParse(line.unitPrice).success) issue(["lines", index, "unitPrice"], `${invoice.currency} supports ${precision} fractional digits.`);
  });
  if (!context.issues.length) {
    const totals = calculate(invoice);
    const limit = 1_000_000_000n * 10n ** BigInt(precision);
    if (totals.balance < 0n) issue(["paid"], "Amount paid cannot exceed the grand total.");
    if (totals.subtotal >= limit || totals.total >= limit) issue(["lines"], `Subtotal and grand total must each be below ${invoice.currency} 1,000,000,000.`);
  }
});

export const ruleSchema = z.strictObject({ poRequired: z.boolean(), compareHours: z.boolean(), documents: z.array(requiredText(80)).max(8) });
export const templateSchema = z.strictObject({ name: requiredText(70), settings: settingsSchema, company: companySchema });
export const agencyNameSchema = requiredText(80);
export type Invoice = z.infer<typeof invoiceSchema>;
export type InvoicePresentation = "agency-draft" | "finished";
export type Settings = z.infer<typeof settingsSchema>;
export type ClientRule = z.infer<typeof ruleSchema>;
export type Template = z.infer<typeof templateSchema>;

export const defaults: Settings = { layout: "ledger", font: "sans", primary: "#155448", secondary: "#28382F" };
export const emptyLine: Invoice["lines"][number] = { description: "", quantity: "1", unit: "item", unitPrice: "0", tax: "0", discount: "0" };
export const emptyCompany: Invoice["company"] = { name: "", address: "", email: "", phone: "", website: "", taxId: "" };

export function newInvoice(today: string): Invoice {
  return {
    company: emptyCompany, client: { name: "", address: "", email: "", taxId: "" }, settings: defaults,
    number: "", invoiceDate: today, dueDate: today, period: "", purchaseOrder: "", currency: "USD", terms: "",
    lines: [emptyLine], charges: "0", paid: "0", payment: "", bank: "", footer: "", conditions: "", signatory: "",
    assets: {}, approvedHours: "", evidence: [],
  };
}

export function scaled(value: string, precision: number): bigint {
  const [whole, fractional = ""] = value.split(".");
  return BigInt(whole + fractional.padEnd(precision, "0"));
}

const halfUp = (value: bigint, denominator: bigint) => (value + denominator / 2n) / denominator;

export function calculate(invoice: Invoice) {
  const precision = currencies[invoice.currency];
  let subtotal = 0n;
  let discounts = 0n;
  let taxes = 0n;
  const breakdown = new Map<string, bigint>();
  const hasTreatments = invoice.lines.some((line) => line.taxTreatment !== undefined);
  function recordTax(label: string, amount: bigint) {
    breakdown.set(label, (breakdown.get(label) ?? 0n) + amount);
  }
  const lines = invoice.lines.map((line) => {
    const gross = halfUp(scaled(line.quantity, 3) * scaled(line.unitPrice, precision), 1_000n);
    const discount = halfUp(gross * scaled(line.discount, 2), 10_000n);
    const taxBase = (gross - discount) * scaled(line.tax, 2);
    const treatment = line.taxTreatment;
    let tax: bigint;
    if (treatment === "CGST + SGST" || treatment === "CGST + UTGST") {
      const component = halfUp(taxBase, 20_000n);
      recordTax("CGST", component);
      recordTax(treatment === "CGST + SGST" ? "SGST" : "UTGST", component);
      tax = component * 2n;
    } else {
      tax = halfUp(taxBase, 10_000n);
      if (hasTreatments && (tax > 0n || treatment)) recordTax(treatment ?? invoice.taxLabel ?? "Tax", tax);
    }
    subtotal += gross;
    discounts += discount;
    taxes += tax;
    return gross - discount + tax;
  });
  const charges = scaled(invoice.charges, precision);
  const paid = scaled(invoice.paid, precision);
  const total = subtotal - discounts + taxes + charges;
  return { lines, subtotal, discounts, taxes, charges, paid, total, balance: total - paid, breakdown };
}

export function money(value: bigint, currency: Currency, grouping = true) {
  const precision = currencies[currency];
  const unit = 10n ** BigInt(precision);
  const whole = value / unit;
  const digits = grouping ? new Intl.NumberFormat("en-US").format(whole) : String(whole);
  return precision ? `${digits}.${String(value % unit).padStart(precision, "0")}` : digits;
}

export function visibleTotals(invoice: Invoice) {
  const calculation = calculate(invoice);
  return {
    lines: calculation.lines.map((value) => money(value, invoice.currency)),
    subtotal: money(calculation.subtotal, invoice.currency), discounts: money(calculation.discounts, invoice.currency),
    taxes: money(calculation.taxes, invoice.currency), charges: money(calculation.charges, invoice.currency),
    total: money(calculation.total, invoice.currency), paid: money(calculation.paid, invoice.currency),
    balance: money(calculation.balance, invoice.currency),
    ...(calculation.breakdown.size > 0 && { taxBreakdown: Array.from(calculation.breakdown, ([label, value]) => ({ label, amount: money(value, invoice.currency) })) }),
  };
}

export type InvoiceFinding = { code: string; severity: "blocker" | "warning"; expected: string; actual: string; explanation: string };

export function evaluate(invoice: Invoice, rule: ClientRule | null): InvoiceFinding[] {
  if (!rule) return [{ code: "CLIENT_RULES_UNSET", severity: "warning", expected: "Configured client requirements", actual: "No policy recorded", explanation: "Confirm the client’s requirements before submission." }];
  const findings: InvoiceFinding[] = [];
  if (rule.poRequired && !invoice.purchaseOrder) findings.push({ code: "PO_REQUIRED", severity: "blocker", expected: "Client purchase order number", actual: "Missing", explanation: "This client requires a purchase order reference." });
  if (rule.compareHours) {
    const hours = invoice.lines.filter(({ unit }) => /^(h|hr|hrs|hour|hours)$/i.test(unit)).reduce((sum, { quantity }) => sum + scaled(quantity, 3), 0n);
    const billed = `${hours / 1_000n}.${String(hours % 1_000n).padStart(3, "0")} h billed`;
    if (!invoice.approvedHours) findings.push({ code: "APPROVED_HOURS_MISSING", severity: "blocker", expected: "Approved timesheet hours", actual: billed, explanation: "Enter the approved hours from the source timesheet before submission." });
    else if (scaled(invoice.approvedHours, 3) !== hours) findings.push({ code: "HOURS_MISMATCH", severity: "blocker", expected: `${invoice.approvedHours} h approved`, actual: billed, explanation: "Billed hours and entered approved hours differ. Neither value was changed." });
    else findings.push({ code: "HOURS_REVIEW_REQUIRED", severity: "warning", expected: "Verified approved timesheet", actual: `${invoice.approvedHours} h entered manually`, explanation: "Confirm the approved source before submission." });
  }
  for (const document of rule.documents) {
    const present = invoice.evidence.some((value) => value.toLowerCase() === document.toLowerCase());
    findings.push({ code: present ? "EVIDENCE_UNVERIFIED" : "DOCUMENT_MISSING", severity: present ? "warning" : "blocker", expected: document,
      actual: present ? "Marked available" : "Not listed", explanation: present ? "Confirm the source document before submission." : "The client requires this supporting document." });
  }
  return findings;
}
