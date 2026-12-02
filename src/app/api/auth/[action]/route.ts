import type { NextRequest } from "next/server";
import { handleAuth } from "../../../../modules/auth/http";

export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  return handleAuth(request, (await context.params).action);
}
