import { strToU8, zipSync } from "fflate";
import type { z } from "zod";
import { invoiceSchema, visibleTotals, type InvoicePresentation } from "./domain";
import { invoiceLatex } from "./latex";
import { compileInvoice } from "./renderer";

function freezeTree<T extends object>(value: T): Readonly<T> {
  for (const child of Object.values(value)) {
    if (child && typeof child === "object") freezeTree(child);
  }
  return Object.freeze(value);
}

export function invoiceGenerationSchema(presentation: InvoicePresentation) {
  return invoiceSchema.transform((invoice) => {
    const layout = invoice.settings.layout;
    const draftRevision = layout === "ledger" || layout === "letterhead" ? "xelatex-2" : "xelatex-3";
    const finishedRevision = invoice.lines.some((line) => line.taxTreatment) ? "xelatex-6" : invoice.taxLabel ? "xelatex-5" : "xelatex-4";
    return freezeTree({
      invoice,
      presentation,
      rendererRevision: presentation === "agency-draft" ? draftRevision : finishedRevision,
      totals: visibleTotals(invoice),
    });
  }).brand<"InvoiceGenerationSnapshot">();
}

export type InvoiceGenerationSnapshot = z.infer<ReturnType<typeof invoiceGenerationSchema>>;

function sourcePackageReadme(presentation: InvoicePresentation) {
  const draft = presentation === "agency-draft";
  return `Editable invoice${draft ? " draft" : ""}

Compile in Overleaf
1. From the projects dashboard, create a new project by uploading this ZIP.
2. Open the project settings and select Compiler. Choose XeLaTeX and set
   invoice.tex as the main document.
3. Select Recompile.

Keep the included PNG files beside invoice.tex with their original filenames.
The ZIP includes logo.png, signature.png and stamp.png when the invoice uses them.
If you started by pasting the LaTeX source into Overleaf, upload any referenced
PNG files from this package to the same folder as the main .tex file.

Compile locally
Extract the ZIP, then run xelatex -no-shell-escape invoice.tex twice from that
folder. Requires geometry, fontspec, array, longtable, booktabs, graphicx,
xcolor, fancyhdr and ragged2e, plus the selected Noto Sans or Noto Serif font
and Noto Sans CJK SC. Fonts and the TeX distribution are not bundled.
${draft ? "The PDF was generated as a draft.\n" : ""}`;
}

function renderSnapshot(snapshot: InvoiceGenerationSnapshot, preview: boolean) {
  const tex = invoiceLatex(snapshot.invoice, snapshot.totals, snapshot.presentation);
  return { tex, result: compileInvoice(tex, snapshot.invoice.assets, preview) };
}

export async function previewInvoice(snapshot: InvoiceGenerationSnapshot) {
  const { result } = renderSnapshot(snapshot, true);
  const { pages, images } = await result;
  return { pages, images: images! };
}

export async function generateInvoice(snapshot: InvoiceGenerationSnapshot) {
  const { tex, result } = renderSnapshot(snapshot, false);
  const { pdf, pages, assets } = await result;
  const bundled: Record<string, Uint8Array> = {
    "invoice.tex": strToU8(tex),
    "README.txt": strToU8(sourcePackageReadme(snapshot.presentation)),
  };
  for (const [name, data] of Object.entries(assets ?? {})) bundled[name] = Buffer.from(data, "base64");
  return { tex, pdf: Buffer.from(pdf!, "base64"), zip: Buffer.from(zipSync(bundled)), pages };
}
