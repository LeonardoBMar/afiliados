import { readFilters } from "@/features/search/navigation";
import { isDevelopment } from "@/lib/env/server";
import { readResults } from "@/features/search/dal";
import {
  filterPreviewSchema,
  searchInput,
} from "@/features/search/result-schemas";

export async function GET(request: Request) {
  if (!isDevelopment) return new Response(null, { status: 404 });
  const headers = { "Cache-Control": "no-store" };
  const params = new URL(request.url).searchParams;
  const filters = readFilters(params);
  const values = params.getAll("q");
  const parsed = searchInput.safeParse(
    values.length > 1 ? null : (values[0] ?? ""),
  );
  if (!parsed.success || !filters.success)
    return new Response(null, { status: 400, headers });
  try {
    return Response.json(
      filterPreviewSchema
        .strip()
        .parse(await readResults(parsed.data, undefined, filters.data)),
      {
        headers,
      },
    );
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
