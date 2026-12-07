export type ReminderInvoice = {
  number: string;
  client: string;
  email: string;
  company: string;
  companyEmail: string;
  currency: string;
  balance: string;
  dueDate: string;
};

export function reminderMessage(invoice: ReminderInvoice) {
  const due = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(new Date(invoice.dueDate));
  return {
    to: invoice.email,
    subject: `Payment reminder for invoice ${invoice.number}`,
    text: `Hi ${invoice.client},\n\nThis is a reminder about invoice ${invoice.number} from ${invoice.company}. The invoice shows a balance of ${invoice.currency} ${invoice.balance}, due ${due}.\n\nIf you've already paid, thank you.\n\n${invoice.company}`,
  };
}

export type ReminderPreview = ReturnType<typeof reminderMessage>;
export type ReminderState = "pending" | "sent" | "failed" | "unconfirmed";
