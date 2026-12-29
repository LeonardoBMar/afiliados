import { checkGuidedDesktop } from "@/features/guided-setup/reconfirmation/desktop.server";
import {
  guidedDesktopExitInputSchema,
  guidedReconfirmationInputSchema,
} from "@/features/guided-setup/reconfirmation/reconfirmation-schemas";
import { reconfirmGuidedSetup } from "@/features/guided-setup/reconfirmation/reconfirmation.server";
import { isDevelopment } from "@/lib/env/server";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404, headers });

  const body: unknown = await request.json().catch(() => null);
  const input = guidedReconfirmationInputSchema
    .or(guidedDesktopExitInputSchema)
    .safeParse(body);
  if (!input.success) return new Response(null, { status: 400, headers });

  const result =
    "desktopId" in input.data
      ? await checkGuidedDesktop(input.data, request.signal)
      : await reconfirmGuidedSetup(input.data, request.signal);
  if (result.status === "error" && result.reason === "rejected")
    return Response.json(result, { status: 400, headers });
  if (result.status === "error" && result.reason === "service-unavailable")
    return Response.json(result, { status: 503, headers });
  return Response.json(result, { headers });
}
