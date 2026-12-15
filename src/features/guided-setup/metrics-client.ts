import {
  guidedMetricsSummarySchema,
  type GuidedMetricsPeriod,
  type GuidedMetricsEvent,
} from "./metrics";

const endpoint = "/api/modo-guiado/metricas";
// Serializar eventos sem atrasar a consulta ou o gesto de abertura da loja.
let pending = Promise.resolve();
export function recordMetric(scope: string, event: GuidedMetricsEvent) {
  pending = pending
    .then(async () => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, event }),
        keepalive: true,
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok)
        window.dispatchEvent(new Event("guided-metrics-updated"));
    })
    .catch(() => {
      // A falha da demonstração não impede a consulta.
    });
}

export async function readMetrics(
  scope: string,
  period: GuidedMetricsPeriod,
  signal: AbortSignal,
) {
  await pending;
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
