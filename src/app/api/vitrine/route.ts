import { readShowcaseFilters } from "@/features/showcase/filters";
import { readShowcase } from "@/features/showcase/read-showcase.server";
import { isDevelopment } from "@/lib/env/server";

export async function GET(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404 });

  const filters = readShowcaseFilters(new URL(request.url).searchParams);
  return Response.json(await readShowcase(filters));
}
