import { z } from "zod";
import { pendingMetricsPrefix as pendingKey } from "@/lib/guided-storage-keys";
import { requestJson, sendRequest } from "@/lib/http";
import { guidedRecoveryMs } from "../schemas";
import {
  guidedMetricsEventSchema,
  guidedMetricsSummarySchema,
  metricProfile,
} from "./metrics-schemas";
import type { GuidedSession } from "../session/guided-session";
import type {
  GuidedMetricsEvent,
  GuidedMetricsPeriod,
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
    const deliveries = buffered.safeParse(JSON.parse(raw)).data;
    if (!deliveries) return;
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
        await sendRequest(endpoint, {
          body: { scope: item.scope, event: item.event },
          keepalive: true,
        });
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

export function recordSessionMetric(
  { demo, submission, startedAt, displayed }: GuidedSession,
  type: "started" | "switched",
) {
  if (!demo) return;
  const { request, attemptId } = submission;
  if (type === "started") {
    recordMetric(demo.scope, {
      type,
      attemptId,
      confirmedAt: new Date(startedAt).toISOString(),
      ...metricProfile(request),
      preference: request.preference ?? "compare",
    });
  } else if (displayed)
    recordMetric(demo.scope, { type, attemptId, modality: displayed });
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
  return requestJson(endpoint, guidedMetricsSummarySchema, {
    body: { scope, period },
    signal,
  });
}
