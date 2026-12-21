import { attemptSchema, editResultSchema } from "@/features/admin/schemas";
import { referenceTime } from "./catalog";

export function createAdminFixtures() {
  const attempts = Array.from({ length: 10 }, (_, index) =>
    attemptSchema.parse({
      id: `tentativa-${index}`,
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      result: demoResult(index),
      exited: index < 2,
    }),
  );
  const confirmation = editResultSchema.parse({
    status: "saved",
    event: {
      action: "confirm-offer",
      resourceId: "oferta-cpu",
      revision: 2,
      actorId: "admin-a",
      occurredAt: referenceTime,
    },
  });
  const conflict = editResultSchema.parse({
    status: "conflict",
    currentRevision: 2,
  });
  return { attempts, confirmation, conflict };
}

function demoResult(index: number) {
  if (index < 6) return "recommended";
  return index < 9 ? "over-budget" : "unavailable";
}
