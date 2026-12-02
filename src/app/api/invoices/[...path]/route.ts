import type { NextRequest } from "next/server";
import { handleInvoice } from "../../../../modules/invoices/http";

type Context = { params: Promise<{ path: string[] }> };

async function route(request: NextRequest, context: Context) {
  return handleInvoice(request, (await context.params).path);
}

export const runtime = "nodejs";
export { route as GET, route as POST };
