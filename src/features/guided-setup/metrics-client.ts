import { guidedRecoveryMs } from "./schemas";
import {
  guidedMetricsSummarySchema,
  type GuidedMetricsPeriod,
  type GuidedMetricsEvent,
} from "./metrics";

const endpoint = "/api/modo-guiado/metricas";
// Uma entrega por vez mantém a ordem de início, apresentação e saída.
// Na reconexão, repetimos só eventos que o servidor pode deduplicar.
type Delivery = { scope: string; event: GuidedMetricsEvent; queuedAt: number };
const queue: Delivery[] = [];
let pending = Promise.resolve();
function flush() {
  pending = pending.then(async () => {
    while (queue.length) {
      const item = queue[0];
      if (!item) return;
      if (Date.now() - item.queuedAt >= guidedRecoveryMs) {
        queue.shift();
        continue;
      }
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scope: item.scope, event: item.event }),
          keepalive: true,
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error("Registro indisponível");
      } catch {
        if (item.event.type === "blocked") queue.shift();
        window.addEventListener("online", flush, { once: true });
        return;
      }
      queue.shift();
      window.dispatchEvent(new Event("guided-metrics-updated"));
    }
    window.removeEventListener("online", flush);
  });
  return pending;
}
export function recordMetric(scope: string, event: GuidedMetricsEvent) {
  queue.push({ scope, event, queuedAt: Date.now() });
  void flush();
}
export async function readMetrics(
  scope: string,
  period: GuidedMetricsPeriod,
  signal: AbortSignal,
) {
  await flush();
  if (queue.length) throw new Error("Registro pendente");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope, period }),
    signal,
  });
  if (!response.ok) throw new Error("Resumo indisponível");
  const raw: unknown = await response.json();
  return guidedMetricsSummarySchema.parse(raw);
}
