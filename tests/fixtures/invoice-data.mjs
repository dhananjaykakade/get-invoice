export const exampleInvoice = {
  company: { name: "Northline Advisory", address: "12 Beacon Street\nBoston, MA 02108", email: "billing@example.com", phone: "+1 617 555 0142", website: "example.com", taxId: "AB-12345" },
  client: { name: "Meridian Design", address: "45 River Road\nProvidence, RI 02903", email: "accounts@example.com", taxId: "" },
  settings: { layout: "ledger", font: "sans", primary: "#155448", secondary: "#28382F" },
  number: "INV-2026-1201", invoiceDate: "2026-12-02", dueDate: "2027-01-01", period: "November 2026", purchaseOrder: "",
  currency: "USD", terms: "Net 30", lines: [{ description: "Design systems consultation", quantity: "12.5", unit: "hours", unitPrice: "150.00", tax: "8.25", discount: "5" }],
  charges: "25.00", paid: "100.00", payment: "Include the invoice number in the payment reference.", bank: "", footer: "Thank you for working with us.", conditions: "", signatory: "", assets: {},
  approvedHours: "11.5", evidence: [],
};

export const tinyPng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j/1sAAAAASUVORK5CYII=";
