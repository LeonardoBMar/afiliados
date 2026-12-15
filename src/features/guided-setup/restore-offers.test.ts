import { expect, it, vi } from "vitest";
import { createMockQuery } from "../../mocks/recommendations";
import { toGuidedConsultationResult } from "./consultation-result";
import { restoreOffers, saveOffers } from "./restore-offers";
import { selectedOffer } from "./offer-selection";

async function fixture() {
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  } as const;
  const demo = {
    scope: crypto.randomUUID(),
    scenario: "available" as const,
    submission: { attemptId: crypto.randomUUID(), request },
  };
  const result = toGuidedConsultationResult(
    await createMockQuery("available")(request),
    crypto.randomUUID(),
  );
  if (result.status !== "recommended") throw new Error("Sem torre");
  const cpu = result.configuration.items.find((part) => part.id === "cpu");
  const alternative = cpu?.offers[1];
  if (!cpu || !alternative) throw new Error("Sem alternativa");
  const choices = new Map([[cpu.id, alternative]]);
  const saved = saveOffers(result.configuration, choices, {
    visible: true,
    expanded: [cpu.id],
    confirmation: "pending",
    needsReview: false,
  });
  if (!saved) throw new Error("Sem referência");
  return { demo, result, cpu, saved };
}

it("reconfere a torre com a seleção anterior sem aceitar o excesso automaticamente", async () => {
  const { demo, result, cpu, saved } = await fixture();
  const read = vi.fn().mockResolvedValue({
    status: "approved",
    result,
    destination: "/modo-guiado/saida",
    affiliate: true,
  });
  const restored = await restoreOffers(
    demo,
    result.configuration,
    saved,
    read,
    new AbortController().signal,
  );
  expect(read.mock.calls[0]?.[0]).toMatchObject({
    ...demo,
    choices: saved.choices,
    confirmedTotalCents: 453000,
    revisionToken: saved.revisionToken,
  });
  expect(restored.selection?.confirmation).toBe("pending");
  expect(selectedOffer(cpu, restored.selection!.choices).storeId).toBe(
    "loja-b",
  );
});

it("uma troca de torre descarta as lojas anteriores e pede revisão", async () => {
  const { demo, result, cpu, saved } = await fixture();
  const read = vi
    .fn()
    .mockResolvedValue({ status: "blocked", reason: "tower-replaced", result });
  const restored = await restoreOffers(
    demo,
    result.configuration,
    saved,
    read,
    new AbortController().signal,
  );
  expect(restored.outcome).toEqual({
    status: "blocked",
    reasons: ["tower-replaced"],
  });
  expect(restored.selection?.review?.title).toBe("A configuração mudou");
  expect(selectedOffer(cpu, restored.selection!.choices).storeId).toBe(
    "loja-a",
  );
  expect(restored.selection?.expanded).toEqual([]);
});
