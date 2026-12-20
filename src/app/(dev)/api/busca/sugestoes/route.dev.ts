import { readFilters } from "@/features/search/navigation";
import { isDevelopment } from "@/lib/env/server";
import { readSuggestions } from "@/features/search/dal";
import { searchInput } from "@/features/search/result-schemas";

export async function GET(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404 });
  const headers = { "Cache-Control": "no-store" };
  const params = new URL(request.url).searchParams;
  const filters = readFilters(params);
  const values = params.getAll("q");
  const parsed = searchInput.safeParse(values.length === 1 ? values[0] : null);
  if (!parsed.success || !filters.success)
    return new Response(null, { status: 400, headers });
  try {
    return Response.json(await readSuggestions(parsed.data, filters.data), {
      headers,
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
