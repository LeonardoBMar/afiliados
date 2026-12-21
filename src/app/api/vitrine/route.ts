import { readShowcaseFilters } from "@/features/showcase/filters";
import { readShowcase } from "@/features/showcase/read-showcase.server";
import { isDevelopment } from "@/lib/env/server";

const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  if (!isDevelopment) return new Response(null, { headers, status: 404 });

  const { searchParams } = new URL(request.url);
  const filters = readShowcaseFilters(searchParams);
  try {
    return Response.json(
      await readShowcase(
        filters,
        searchParams,
        searchParams.get("tentarNovamente") === "1",
      ),
      { headers },
    );
  } catch {
    return new Response(null, { headers, status: 503 });
  }
}
