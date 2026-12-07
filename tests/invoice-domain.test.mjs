import assert from "node:assert/strict";
import test from "node:test";
import { calculate, evaluate, invoiceSchema, layouts, templateSchema, visibleTotals } from "../src/modules/invoices/domain.ts";
import { exampleInvoice } from "./fixtures/invoice-data.mjs";
import { hasNoInvoiceBalance, invoicePaymentStatus } from "../src/modules/freelancer/payment-status.ts";

test("treats the UTC due date as unpaid and the following day as overdue", () => {
  assert.equal(invoicePaymentStatus(false, "2026-12-07", "2026-12-06"), "Unpaid");
  assert.equal(invoicePaymentStatus(false, "2026-12-07", "2026-12-07"), "Unpaid");
  assert.equal(invoicePaymentStatus(false, "2026-12-07", "2026-12-08"), "Overdue");
  assert.equal(invoicePaymentStatus(true, "2026-12-07", "2026-12-08"), "Paid");
  for (const value of ["0", "0.00", "0.000"]) assert.equal(hasNoInvoiceBalance(value), true);
  for (const value of ["0.001", "1,000.00"]) assert.equal(hasNoInvoiceBalance(value), false);
});

test("rounds each line in currency minor units before computing discounts and taxes", () => {
  const draft = invoiceSchema.parse(exampleInvoice);
  assert.deepEqual(visibleTotals(draft), { lines: ["1,928.20"], subtotal: "1,875.00", discounts: "93.75", taxes: "146.95", charges: "25.00", total: "1,953.20", paid: "100.00", balance: "1,853.20" });
  draft.currency = "KWD";
  draft.lines = [{ ...draft.lines[0], quantity: "0.500", unitPrice: "0.001", tax: "0", discount: "0" }];
  draft.paid = "0";
  assert.equal(calculate(draft).subtotal, 1n);
});

test("uses the discounted line amount and rounds GST components independently", () => {
  const line = { ...exampleInvoice.lines[0], quantity: "1", unitPrice: "100.00", tax: "18", discount: "10" };
  const invoice = invoiceSchema.parse({ ...exampleInvoice, currency: "INR", charges: "0", paid: "0", lines: [
    { ...line, taxTreatment: "IGST" },
    { ...line, taxTreatment: "CGST + SGST" },
    { ...line, taxTreatment: "CGST + UTGST", unitPrice: "0.06", discount: "0" },
    { ...line, taxTreatment: "VAT", tax: "5" },
  ] });
  const totals = visibleTotals(invoice);
  assert.deepEqual(totals.taxBreakdown, [
    { label: "IGST", amount: "16.20" }, { label: "CGST", amount: "8.11" },
    { label: "SGST", amount: "8.10" }, { label: "UTGST", amount: "0.01" }, { label: "VAT", amount: "4.50" },
  ]);
  assert.equal(totals.taxes, "36.92");
  assert.equal(totals.total, "306.98");
});

test("rejects invalid money precision, exponents, dates, negative and overpaid drafts", () => {
  for (const input of [
    { ...exampleInvoice, currency: "JPY" }, { ...exampleInvoice, dueDate: "2026-11-01" },
    { ...exampleInvoice, paid: "999999" }, { ...exampleInvoice, charges: "-1" },
    { ...exampleInvoice, lines: [{ ...exampleInvoice.lines[0], tax: "1e1" }] },
    { ...exampleInvoice, lines: [{ ...exampleInvoice.lines[0], quantity: "bad" }] },
  ]) assert.equal(invoiceSchema.safeParse(input).success, false);
});

test("reports client PO, hours and evidence without changing invoice data", () => {
  const draft = invoiceSchema.parse(exampleInvoice);
  const findings = evaluate(draft, { poRequired: true, compareHours: true, documents: ["Signed scope"] });
  assert.deepEqual(findings.map(({ code, severity }) => [code, severity]), [["PO_REQUIRED", "blocker"], ["HOURS_MISMATCH", "blocker"], ["DOCUMENT_MISSING", "blocker"]]);
  assert.equal(draft.lines[0].quantity, "12.5");
  assert.equal(draft.approvedHours, "11.5");
  assert.equal(evaluate({ ...draft, evidence: ["signed scope"] }, { poRequired: false, compareHours: false, documents: ["Signed scope"] })[0].code, "EVIDENCE_UNVERIFIED");
});

test("invoices and agency templates accept the same controlled layouts", () => {
  for (const layout of [...layouts, "custom-tex"]) {
    const settings = { ...exampleInvoice.settings, layout };
    const allowed = layout !== "custom-tex";
    assert.equal(invoiceSchema.safeParse({ ...exampleInvoice, settings }).success, allowed);
    assert.equal(templateSchema.safeParse({ name: "Agency design", company: exampleInvoice.company, settings }).success, allowed);
  }
});
