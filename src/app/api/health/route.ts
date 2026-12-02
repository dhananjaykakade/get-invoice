/** Liveness only. Dependency readiness belongs to the deployment milestone. */
export function GET(): Response {
  return Response.json({ status: "ok" }, {
    headers: { "Cache-Control": "no-store" },
  });
}
