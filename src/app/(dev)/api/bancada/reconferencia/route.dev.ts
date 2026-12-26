import { verifyWorkbenchExit } from "@/features/build/workbench-exit.server";
import { isDevelopment } from "@/lib/env/server";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404, headers });
  const body: unknown = await request.json().catch(() => null);
  const result = await verifyWorkbenchExit(body);
  if (result.status === "invalid-input")
    return new Response(null, { status: 400, headers });
  if (result.status === "failure")
    return new Response(null, { status: 503, headers });
  return Response.json(result, { headers });
}
