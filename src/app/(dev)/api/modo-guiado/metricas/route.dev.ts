import { isDevelopment } from "@/lib/env/server";
import { handleSimulation } from "@/features/guided-setup/metrics/metrics-server";
export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404 });
  const body: unknown = await request.json().catch(() => null);
  return handleSimulation(body);
}
