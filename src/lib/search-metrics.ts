import { z } from "zod";
import { searchMetricsKey } from "./search-storage-keys";
const names = z.enum([
  "search",
  "empty",
  "recovery",
  "filter",
  "detail",
  "addition",
  "replacement",
  "comparison",
  "exit",
]);
const metrics = z.strictObject({
  counts: z.partialRecord(names, z.int().nonnegative()),
  empty: z.boolean(),
});
type EventName =
  Exclude<z.infer<typeof names>, "search" | "recovery"> | "results";
export function readSearchMetrics(): z.infer<typeof metrics> {
  try {
    const raw = sessionStorage.getItem(searchMetricsKey);
    if (raw) {
      const parsed = metrics.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // Armazenamento bloqueado ou JSON truncado.
  }
  return { counts: {}, empty: false };
}
export function recordSearchEvent(event: EventName) {
  const state = readSearchMetrics();
  function increment(name: z.infer<typeof names>) {
    state.counts[name] = (state.counts[name] ?? 0) + 1;
  }
  if (event === "results" || event === "empty") {
    increment("search");
    if (event === "results" && state.empty) increment("recovery");
    state.empty = event === "empty";
  }
  if (event !== "results") increment(event);
  try {
    sessionStorage.setItem(searchMetricsKey, JSON.stringify(state));
  } catch {
    // Métricas locais opcionais não bloqueiam a jornada.
  }
}
