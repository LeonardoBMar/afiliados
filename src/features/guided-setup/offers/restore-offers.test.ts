import { expect, it, vi } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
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
  const restored = await restoreOffers(demo, result.configuration, saved, {
    read,
    signal: new AbortController().signal,
  });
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
  const restored = await restoreOffers(demo, result.configuration, saved, {
    read,
    signal: new AbortController().signal,
  });
  expect(restored.outcome).toEqual({
    status: "blocked",
    reasons: ["tower-replaced"],
  });
  expect(restored.selection?.review).toEqual({
    kind: "review",
    title: "A configuração mudou",
    details: [
      "A torre anterior não está mais disponível. Revise a nova configuração completa.",
    ],
  });
  expect(restored.selection?.confirmation).toBeUndefined();
  expect(selectedOffer(cpu, restored.selection!.choices).storeId).toBe(
    "loja-a",
  );
  expect(restored.selection?.expanded).toEqual([]);
});

it("sem seleção salva reconfere o mínimo completo sem abrir a comparação", async () => {
  const { demo, result } = await fixture();
  const read = vi.fn().mockResolvedValue({
    status: "approved",
    result,
    destination: "/modo-guiado/saida",
    affiliate: false,
  });
  const signal = new AbortController().signal;
  const restored = await restoreOffers(demo, result.configuration, undefined, {
    read,
    signal,
  });
  expect(read).toHaveBeenCalledWith(
    {
      ...demo,
      revisionToken: result.configuration.revisionToken,
      confirmedTotalCents: 442000,
      targetPartId: result.configuration.items[0]?.id,
      choices: result.configuration.items.map((part) => ({
        partId: part.id,
        offerId: part.offers[0].id,
      })),
    },
    signal,
  );
  expect(restored.outcome).toEqual({ status: "verified" });
  expect(restored.selection).toMatchObject({
    visible: false,
    expanded: [],
    confirmation: undefined,
    review: undefined,
  });
});

it("não tenta reconferir sem seleção e sem token da revisão", async () => {
  const { demo, result } = await fixture();
  const read = vi.fn();
  await expect(
    restoreOffers(
      demo,
      { ...result.configuration, revisionToken: undefined },
      undefined,
      { read, signal: new AbortController().signal },
    ),
  ).rejects.toThrow("Referência ausente");
  expect(read).not.toHaveBeenCalled();
});

it.each(["oferta ausente", "escolha excedente", "total divergente"])(
  "recusa aprovação incompatível com a seleção salva por %s",
  async (scenario) => {
    const { demo, result, cpu, saved } = await fixture();
    if (scenario === "oferta ausente") cpu.offers.splice(1);
    if (scenario === "escolha excedente")
      saved.choices.push({ partId: "extra", offerId: "extra" });
    if (scenario === "total divergente") saved.confirmedTotalCents++;
    const read = async () => ({
      status: "approved",
      result,
      affiliate: true,
      destination: "/modo-guiado/saida",
    });
    await expect(
      restoreOffers(demo, result.configuration, saved, {
        read,
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow("Seleção divergente");
  },
);

it("reabre a comparação para revisar a oferta substituída sem manter a confirmação", async () => {
  const { demo, result, cpu, saved } = await fixture();
  cpu.offers.splice(1);
  const read = async () => ({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: cpu.id, reason: "offer" }],
    result,
  });
  const restored = await restoreOffers(
    demo,
    result.configuration,
    {
      ...saved,
      visible: false,
      confirmation: "confirmed",
      pendingReview: {
        title: "A configuração mudou",
        details: ["Aviso anterior."],
      },
    },
    { read, signal: new AbortController().signal },
  );
  expect(restored.outcome).toEqual({ status: "blocked", reasons: ["offer"] });
  expect(restored.selection).toMatchObject({
    visible: true,
    expanded: ["cpu"],
    confirmation: undefined,
    review: {
      kind: "review",
      title: "As condições mudaram",
      details: [cpu.name + " — a oferta foi substituída."],
    },
  });
  expect(restored.selection?.choices.has(cpu.id)).toBe(false);
  expect(restored.selection?.choices.size).toBe(
    result.configuration.items.length - 1,
  );
});

it("rejeita uma mudança que não identifica uma peça da configuração", async () => {
  const { demo, result, saved } = await fixture();
  const read = async () => ({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: "inexistente", reason: "price" }],
    result,
  });
  await expect(
    restoreOffers(demo, result.configuration, saved, {
      read,
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow("Peça ausente");
});

it.each([true, false])(
  "a aprovação não dispensa a revisão pendente com detalhes salvos = %s",
  async (withDetails) => {
    const { demo, result, saved } = await fixture();
    const pendingReview = withDetails
      ? {
          title: "A configuração mudou" as const,
          details: ["Revise a torre substituta."],
        }
      : undefined;
    const read = async () => ({
      status: "approved",
      result,
      affiliate: true,
      destination: "/modo-guiado/saida",
    });
    const restored = await restoreOffers(
      demo,
      result.configuration,
      { ...saved, needsReview: true, visible: false, pendingReview },
      { read, signal: new AbortController().signal },
    );
    expect(restored.selection).toMatchObject({
      visible: true,
      confirmation: undefined,
      review: pendingReview ?? {
        title: "As condições mudaram",
        details: ["Há mudanças que ainda precisam da sua confirmação."],
      },
    });
  },
);

it("rejeita uma soma insegura mesmo quando a reconferência bloqueia a saída", async () => {
  const { demo, result, cpu, saved } = await fixture();
  const alternative = cpu.offers[1];
  if (!alternative) throw new Error("Sem alternativa");
  alternative.pixCents = Number.MAX_SAFE_INTEGER;
  const read = async () => ({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: cpu.id, reason: "price" }],
    result,
  });
  await expect(
    restoreOffers(demo, result.configuration, saved, {
      read,
      signal: new AbortController().signal,
    }),
  ).rejects.toThrow("Seleção divergente");
});

it.each([
  { status: "unavailable", reason: "no-complete-offers" },
  { status: "over-budget", minimumCents: 450001, missingCents: 1 },
] as const)(
  "descarta a seleção sem recomendação após $status",
  async (updated) => {
    const { demo, result, saved } = await fixture();
    const read = async () => ({
      status: "blocked",
      reason: updated.status,
      result: updated,
    });
    const restored = await restoreOffers(demo, result.configuration, saved, {
      read,
      signal: new AbortController().signal,
    });
    expect(restored).toEqual({
      result: updated,
      selection: undefined,
      outcome: { status: "blocked", reasons: [updated.status] },
    });
  },
);
