const attachmentTypes = { pdf: "application/pdf", tex: "text/plain; charset=utf-8", zip: "application/zip" } as const;

export type AttachmentFormat = keyof typeof attachmentTypes;

export function parseAttachmentFormat(format: string | null): AttachmentFormat | null {
  return format === "pdf" || format === "tex" || format === "zip" ? format : null;
}

export function invoiceAttachment(id: string, format: AttachmentFormat, content: Buffer | string, headers: Record<string, string>) {
  return new Response(typeof content === "string" ? content : Uint8Array.from(content), { headers: {
    ...headers,
    "Content-Type": attachmentTypes[format],
    "Content-Disposition": `attachment; filename="invoice-${id}.${format}"`,
  } });
}
