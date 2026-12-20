import { z } from "zod";
import { pendingMetricsPrefix as pendingKey } from "@/lib/guided-storage-keys";
import { guidedRecoveryMs } from "../schemas";
import {
  guidedMetricsSummarySchema,
  guidedMetricsEventSchema,
  type GuidedMetricsPeriod,
  type GuidedMetricsEvent,
} from "./metrics-schemas";

const endpoint = "/api/modo-guiado/metricas";
// Uma entrega por vez mantém a ordem de início, apresentação e saída.
// Na reconexão, repetimos só eventos que o servidor pode deduplicar.
type Delivery = { scope: string; event: GuidedMetricsEvent; queuedAt: number };
const queue: Delivery[] = [];
const buffered = z.array(
  z.strictObject({
    event: guidedMetricsEventSchema,
    queuedAt: z.int().nonnegative(),
  }),
);
function restore(scope: string) {
  if (queue.some((item) => item.scope === scope)) return;
  try {
    const raw = sessionStorage.getItem(pendingKey + scope);
    if (!raw) return;
    const deliveries = buffered.parse(JSON.parse(raw));
    for (const item of deliveries) queue.push({ ...item, scope });
  } catch {
    // A navegação também funciona sem armazenamento.
  }
}

function persist(scope: string) {
  try {
    const deliveries = queue
      .filter((item) => item.scope === scope)
      .map(({ event, queuedAt }) => ({ event, queuedAt }));
    if (deliveries.length)
      sessionStorage.setItem(pendingKey + scope, JSON.stringify(deliveries));
    else sessionStorage.removeItem(pendingKey + scope);
  } catch {
    // A fila em memória cobre armazenamento bloqueado.
  }
}
let pending = Promise.resolve();
function flush() {
  pending = pending.then(async () => {
    while (queue.length) {
      const item = queue[0];
      if (!item) return;
      if (Date.now() - item.queuedAt >= guidedRecoveryMs) {
        queue.shift();
        persist(item.scope);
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
        persist(item.scope);
        window.addEventListener("online", flush, { once: true });
        return;
      }
      queue.shift();
      persist(item.scope);
      window.dispatchEvent(new Event("guided-metrics-updated"));
    }
    window.removeEventListener("online", flush);
  });
  return pending;
}

export function recordMetric(scope: string, event: GuidedMetricsEvent) {
  restore(scope);
  if (event.type === "blocked")
    event = { ...event, deliveryId: crypto.randomUUID() };
  queue.push({ scope, event, queuedAt: Date.now() });
  persist(scope);
  void flush();
}

export async function readMetrics(
  scope: string,
  period: GuidedMetricsPeriod,
  signal: AbortSignal,
) {
  restore(scope);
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
