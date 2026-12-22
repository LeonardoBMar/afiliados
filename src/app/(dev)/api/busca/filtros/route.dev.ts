import { readResults } from "@/features/search/dal";
import { readFilters } from "@/features/search/navigation";
import {
  filterPreview,
  searchInputSchema,
} from "@/features/search/result-schemas";
import { isDevelopment } from "@/lib/env/server";

const headers = { "Cache-Control": "no-store" };
export async function GET(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404, headers });
  const params = new URL(request.url).searchParams;
  const filters = readFilters(params);
  const values = params.getAll("q");
  const parsed = searchInputSchema.safeParse(
    values.length > 1 ? null : (values[0] ?? ""),
  );
  if (!parsed.success || !filters.success)
    return new Response(null, { status: 400, headers });
  try {
    return Response.json(
      filterPreview(await readResults(parsed.data, undefined, filters.data)),
      {
        headers,
      },
    );
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
