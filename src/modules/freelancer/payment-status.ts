export type PaymentState = { paid: boolean; version: number };
export type PaymentStatus = "Paid" | "Unpaid" | "Overdue";

export function hasNoInvoiceBalance(balance: string) {
  return /^0(?:\.0{1,3})?$/.test(balance);
}

export function invoicePaymentStatus(paid: boolean, dueDate: string, today: string): PaymentStatus {
  if (paid) return "Paid";
  return dueDate < today ? "Overdue" : "Unpaid";
}
