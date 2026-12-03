import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { strToU8, zipSync } from "fflate";
import type { Invoice } from "./domain";
import { invoiceLatex } from "./latex";

export function rendererRevision(layout: Invoice["settings"]["layout"]) {
  return layout === "ledger" || layout === "letterhead" ? "xelatex-2" : "xelatex-3";
}
const imageName = "invoice-compliance-renderer:1";
const maxOutput = 22_000_000;
const sourcePackageReadme = `Editable invoice draft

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
The PDF was generated as a draft.
`;
let active = 0;

export class RenderError extends Error {
  constructor(readonly code: "RENDER_BUSY" | "RENDER_UNAVAILABLE" | "INVALID_IMAGE" | "PDF_LAYOUT_UNSUPPORTED") { super(code); }
}

type WorkerResult = { pages: number; pdf?: string; assets?: Record<string, string>; images?: string[] };

async function compile(tex: string, invoice: Invoice, preview: boolean): Promise<WorkerResult> {
  if (process.env.INVOICE_RENDERER !== "docker") throw new RenderError("RENDER_UNAVAILABLE");
  if (active >= 2) throw new RenderError("RENDER_BUSY");
  active += 1;
  const name = `invoice-render-${randomUUID()}`;
  try {
    return await new Promise((resolve, reject) => {
      const child = spawn("docker", ["run", "--rm", "--pull=never", "--name", name,
        "--network=none", "--read-only", "--cap-drop=ALL", "--security-opt=no-new-privileges",
        "--memory=512m", "--memory-swap=512m", "--cpus=1", "--pids-limit=32", "--log-driver=none",
        "--tmpfs=/work:rw,noexec,nosuid,nodev,size=48m,mode=1777", "--interactive", imageName],
      { stdio: ["pipe", "pipe", "ignore"], windowsHide: true });
      const chunks: Buffer[] = [];
      let length = 0;
      function terminate() {
        child.kill();
        execFile("docker", ["rm", "-f", name], { timeout: 5_000, windowsHide: true }, () => undefined);
        reject(new RenderError("RENDER_UNAVAILABLE"));
      }
      const timer = setTimeout(terminate, 38_000);
      child.once("error", () => { clearTimeout(timer); reject(new RenderError("RENDER_UNAVAILABLE")); });
      child.stdout.on("data", (data: Buffer) => {
        length += data.length;
        if (length > maxOutput) { terminate(); return; }
        chunks.push(data);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        if (code === 4) { reject(new RenderError("INVALID_IMAGE")); return; }
        if (code === 3 || code === 5) { reject(new RenderError("PDF_LAYOUT_UNSUPPORTED")); return; }
        if (code !== 0) { reject(new RenderError("RENDER_UNAVAILABLE")); return; }
        try {
          const result: WorkerResult = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (!Number.isInteger(result.pages) || result.pages < 1 || result.pages > 24) throw new Error();
          if (preview ? result.images?.length !== result.pages : !result.pdf?.startsWith("JVBERi0")) throw new Error();
          resolve(result);
        } catch { reject(new RenderError("RENDER_UNAVAILABLE")); }
      });
      child.stdin.on("error", () => undefined);
      child.stdin.end(JSON.stringify({ tex, assets: invoice.assets, preview }));
    });
  } finally {
    active -= 1;
  }
}

export async function previewInvoice(invoice: Invoice) {
  const result = await compile(invoiceLatex(invoice), invoice, true);
  return { pages: result.pages, images: result.images! };
}

export async function renderInvoice(invoice: Invoice) {
  const tex = invoiceLatex(invoice);
  const result = await compile(tex, invoice, false);
  const pdf = Buffer.from(result.pdf!, "base64");
  const zipped: Record<string, Uint8Array> = {
    "invoice.tex": strToU8(tex),
    "README.txt": strToU8(sourcePackageReadme),
  };
  for (const [name, data] of Object.entries(result.assets ?? {})) zipped[name] = Buffer.from(data, "base64");
  return { tex, pdf, zip: Buffer.from(zipSync(zipped)), pages: result.pages };
}
