import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { Invoice } from "./domain";

const imageName = "invoice-compliance-renderer:1";
const maxOutput = 22_000_000;
let active = 0;

export class RenderError extends Error {
  constructor(readonly code: "RENDER_BUSY" | "RENDER_UNAVAILABLE" | "INVALID_IMAGE" | "PDF_LAYOUT_UNSUPPORTED") { super(code); }
}

type WorkerResult = { pages: number; pdf?: string; assets?: Record<string, string>; images?: string[] };

export async function compileInvoice(tex: string, assets: Invoice["assets"], preview: boolean): Promise<WorkerResult> {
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
      child.stdin.end(JSON.stringify({ tex, assets, preview }));
    });
  } finally {
    active -= 1;
  }
}
