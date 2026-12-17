import { expect, it, vi } from "vitest";
import { createGuidedQuoteStore } from "./reconfirmation.server";
import { guidedDemoReadSchema } from "../schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

it("recupera uma referência um milissegundo antes e a rejeita no limite de 24 horas", () => {
  let now = new Date("2026-12-13T15:00:00Z");
  const store = createGuidedQuoteStore(() => now);
  const binding = guidedDemoReadSchema.parse({
    scope: crypto.randomUUID(),
    scenario: "available",
    submission: {
      attemptId: crypto.randomUUID(),
      request: {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450000,
      },
    },
  });
  const tower = {
    id: "torre-a",
    revision: 1,
    composition: "[]",
    offersByPart: new Map(),
  };
  const token = store.remember(binding, tower);
  expect(store.recover(binding, token)?.tower).toEqual(tower);

  now = new Date("2026-12-14T14:59:59.999Z");
  const previous = store.recover(binding, token);
  expect(previous?.tower).toEqual(tower);
  if (!previous) throw new Error("Referência deveria continuar disponível.");
  const refreshed = store.remember(binding, tower, previous.expiresAt);
  expect(store.recover(binding, refreshed)?.tower).toEqual(tower);

  now = new Date("2026-12-14T15:00:00Z");
  expect(store.recover(binding, token)).toBeUndefined();
  expect(store.recover(binding, refreshed)).toBeUndefined();
});
