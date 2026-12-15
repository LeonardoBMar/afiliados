import { consultGuidedSetup } from "@/features/guided-setup/actions";
import { guidedDemoReadSchema } from "@/features/guided-setup/schemas";
import { isDevelopment } from "@/lib/env/server";

export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404 });

  const headers = { "Cache-Control": "no-store" };
  const body: unknown = await request.json().catch(() => null);
  const input = guidedDemoReadSchema.safeParse(body);
  if (!input.success) return new Response(null, { status: 400, headers });

  const { scope, scenario, submission } = input.data;
  const result = await consultGuidedSetup(
    scope,
    submission,
    scenario,
    request.signal,
  );
  if (result.status === "error") {
    if (result.reason === "service-unavailable")
      return Response.json(result, { status: 503, headers });
    if (result.reason === "rejected")
      return Response.json(result, { status: 400, headers });
  }
  return Response.json(result, { headers });
}
