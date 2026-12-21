import { handleSimulation } from "@/features/guided-setup/metrics/metrics.server";
import { isDevelopment } from "@/lib/env/server";
const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404, headers });
  const body: unknown = await request.json().catch(() => null);
  const result = handleSimulation(body);
  if (result.status === "summary")
    return Response.json(result.data, { headers });
  return new Response(null, {
    status: result.status === "invalid" ? 400 : 204,
    headers,
  });
}
