import { consultGuidedSetup } from "@/features/guided-setup/consultation/consultation.server";
import { guidedDemoConsultationSchema } from "@/features/guided-setup/schemas";
import { isDevelopment } from "@/lib/env/server";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404, headers });

  const body: unknown = await request.json().catch(() => null);
  const input = guidedDemoConsultationSchema.safeParse(body);
  if (!input.success) return new Response(null, { status: 400, headers });

  const { scope, scenario, submission, restoring } = input.data;
  const result = await consultGuidedSetup(scope, submission, scenario, {
    signal: request.signal,
    restoring: restoring,
  });
  if (result.status === "error") {
    if (result.reason === "service-unavailable")
      return Response.json(result, { status: 503, headers });
    if (result.reason === "rejected")
      return Response.json(result, { status: 400, headers });
  }
  return Response.json(result, { headers });
}
