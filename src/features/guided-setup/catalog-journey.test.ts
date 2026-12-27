import { storeIdSchema } from "@/features/catalog/sellers";
import { expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "@/mocks/catalog";
import { previewRecommendation } from "../recommendations/preview.server";
import { previewShowcase } from "../showcase/preview.server";
import { readRadar } from "../radar/dal";
import {
  createReadShowcase,
  readShowcase,
} from "../showcase/read-showcase.server";
import {
  consultGuidedSetup,
  createGuidedConsultationAction,
} from "./consultation/consultation.server";
import {
  createGuidedQuoteStore,
  createGuidedReconfirmationAction,
} from "./reconfirmation/reconfirmation.server";
import { restoreOffers, saveOffers } from "./offers/restore-offers";
import { selectedConditions } from "./offers/offer-recheck";
import type { GuidedDemoRead } from "./schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

function guidedBinding() {
  return {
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
  } satisfies GuidedDemoRead;
}

it("usa a mesma fonte e o mesmo instante da vitrine até a recuperação", async () => {
  const catalog = createCatalog("single");
  const memory = catalog.offers.find(({ id }) => id === "oferta-memory");
  const tower = catalog.configurations[0];
  if (!memory || !tower) throw new Error("Catálogo de teste incompleto.");
  tower.name = "Configuração do catálogo de teste";
  tower.revision = 17;
  for (const profile of tower.profiles)
    if (profile.purpose !== "study-work" && profile.benchmark)
      profile.benchmark.revision = 17;

  let now = catalogClock();
  memory.sourceExpiresAt = new Date(now.getTime() + 1).toISOString();
  const source = () => ({
    load: async () => catalog,
    clock: () => now,
  });
  const quoteStore = createGuidedQuoteStore(() => now);
  const showcase = createReadShowcase(source);
  const consult = createGuidedConsultationAction(source, quoteStore, () => now);
  const reconfirm = createGuidedReconfirmationAction(source, quoteStore);
  const binding = guidedBinding();
  const { scope, scenario, submission } = binding;
  const params = new URLSearchParams();
  const quote = await consult(scope, submission, scenario);
  if (quote.status !== "recommended" || !quote.configuration.revisionToken)
    throw new Error("Cotação de teste ausente.");
  const { id, name, revision, totalCents, revisionToken } = quote.configuration;
  expect({ id, name, revision, totalCents }).toEqual({
    id: "torre-a",
    name: "Configuração do catálogo de teste",
    revision: 17,
    totalCents: 442000,
  });
  await expect(showcase(submission.request, params)).resolves.toMatchObject({
    status: "available",
    cards: [
      { id, name, revision, totalCents, label: "Configuração disponível" },
    ],
  });

  await expect(
    previewRecommendation(submission.request, scenario, source),
  ).resolves.toMatchObject({
    status: "recommended",
    configuration: { id, name, revision, totalCents },
  });

  const signal = new AbortController().signal;
  const input = {
    ...binding,
    revisionToken,
    targetPartId: "memory",
    ...selectedConditions(quote.configuration, new Map()),
  };
  await expect(reconfirm(input, signal)).resolves.toMatchObject({
    status: "approved",
    result: { configuration: { id, revision, totalCents } },
  });

  now = new Date(now.getTime() + 1);
  await expect(showcase(submission.request, params)).resolves.toEqual({
    status: "unavailable",
    reason: "no-complete-offers",
  });
  await expect(reconfirm(input, signal)).resolves.toMatchObject({
    status: "blocked",
    reason: "unavailable",
    changes: [{ partId: "memory", reason: "expired" }],
  });
  const previous = await consult(scope, submission, scenario, {
    signal,
    restoring: true,
  });
  expect(previous).toEqual(quote);
  await expect(
    restoreOffers(binding, quote.configuration, undefined, {
      read: reconfirm,
      signal,
    }),
  ).resolves.toMatchObject({
    result: { status: "unavailable", reason: "no-complete-offers" },
    selection: undefined,
  });
});

it("recupera uma falha com a mesma tentativa e conserva o prazo original da cotação", async () => {
  const binding = guidedBinding();
  const { scope, scenario, submission } = binding;
  const origin = catalogClock().getTime();
  let attemptTime = origin;
  let readingFails = true;
  const source = () => ({
    load: async () => {
      if (readingFails) throw new Error("Fonte temporariamente indisponível.");
      return createCatalog("single");
    },
    clock: catalogClock,
  });
  const attemptClock = () => new Date(attemptTime);
  const quotes = createGuidedQuoteStore(attemptClock);
  const consult = createGuidedConsultationAction(source, quotes, attemptClock);
  const reconfirm = createGuidedReconfirmationAction(source, quotes);
  const signal = new AbortController().signal;

  await expect(consult(scope, submission, scenario)).resolves.toEqual({
    status: "error",
    reason: "service-unavailable",
  });
  readingFails = false;
  attemptTime += 60_000;
  const result = await consult(scope, submission, scenario, {
    signal,
    restoring: true,
  });
  if (result.status !== "recommended" || !result.configuration.revisionToken)
    throw new Error("Cotação de teste ausente.");
  await expect(consult(scope, submission, scenario)).resolves.toEqual(result);

  const input = {
    ...binding,
    revisionToken: result.configuration.revisionToken,
    targetPartId: "memory",
    ...selectedConditions(result.configuration, new Map()),
  };
  readingFails = true;
  await expect(reconfirm(input, signal)).resolves.toEqual({
    status: "error",
    reason: "service-unavailable",
  });
  readingFails = false;
  attemptTime = origin + 24 * 60 * 60 * 1000 - 1;
  const refreshed = await reconfirm(input, signal);
  if (refreshed.status !== "approved")
    throw new Error("Saída bloqueada antes do limite.");
  attemptTime += 1;
  for (const revisionToken of [
    input.revisionToken,
    refreshed.result.configuration.revisionToken,
  ])
    await expect(
      reconfirm({ ...input, revisionToken }, signal),
    ).resolves.toEqual({
      status: "error",
      reason: "rejected",
    });
});

it("rejeita o cenário de resposta inválida do Guiado", async () => {
  const { scope, submission } = guidedBinding();
  await expect(
    consultGuidedSetup(scope, submission, "failure"),
  ).resolves.toEqual({
    status: "error",
    reason: "invalid-response",
  });
});

it("preserva a loja selecionada ao recuperar um mínimo menor e bloqueia a saída após o prazo", async () => {
  const binding = guidedBinding();
  const { scope, scenario, submission } = binding;
  const catalog = createCatalog("single");
  const memory = catalog.offers.find(({ id }) => id === "oferta-memory");
  if (!memory) throw new Error("Oferta de teste ausente.");
  const origin = catalogClock().getTime();
  let attemptTime = origin;
  const pendingRead = Promise.withResolvers<void>();
  let holdReading = false;
  const source = () => ({
    load: async () => {
      if (holdReading) await pendingRead.promise;
      return catalog;
    },
    clock: catalogClock,
  });
  const attemptClock = () => new Date(attemptTime);
  const quotes = createGuidedQuoteStore(attemptClock);
  const consult = createGuidedConsultationAction(source, quotes, attemptClock);
  const reconfirm = createGuidedReconfirmationAction(source, quotes);
  const signal = new AbortController().signal;

  const result = await consult(scope, submission, scenario);
  if (result.status !== "recommended" || !result.configuration.revisionToken)
    throw new Error("Cotação de teste ausente.");
  const previous = result.configuration;
  const alternative = previous.items.find(({ id }) => id === "cpu")?.offers[1];
  if (!alternative) throw new Error("Oferta alternativa de teste ausente.");
  const choices = new Map([["cpu", alternative]]);
  const saved = saveOffers(previous, choices, {
    visible: true,
    expanded: ["cpu"],
    confirmation: "pending",
    needsReview: false,
  });
  catalog.offers.push({
    ...memory,
    id: "memoria-mais-barata",
    storeId: storeIdSchema.parse("loja-b"),
    pixCents: 54000,
  });
  const restored = await restoreOffers(binding, previous, saved, {
    read: reconfirm,
    signal,
  });
  expect(restored.result).toMatchObject({
    configuration: { id: "torre-a", revision: 1, totalCents: 440000 },
  });
  expect(restored.selection?.choices.get("cpu")).toEqual(alternative);
  expect(restored.selection?.choices.get("memory")?.id).toBe("oferta-memory");
  expect(restored.selection?.confirmation).toBe("pending");

  const input = {
    ...binding,
    revisionToken: result.configuration.revisionToken,
    targetPartId: "memory",
    ...selectedConditions(previous, choices),
  };
  attemptTime += 24 * 60 * 60 * 1000 - 1;
  holdReading = true;
  const exit = reconfirm(input, signal);
  attemptTime += 1;
  pendingRead.resolve();
  await expect(exit).resolves.toEqual({ status: "error", reason: "rejected" });
});

it("mantém a Equilibrada no Guiado ao inverter as entradas e trocar a comissão", async () => {
  const catalog = createCatalog();
  const source = () => ({ load: async () => catalog, clock: catalogClock });
  const showcase = createReadShowcase(source);
  const consult = createGuidedConsultationAction(
    source,
    createGuidedQuoteStore(catalogClock),
    catalogClock,
  );
  const expected = { id: "torre-b", revision: 1, totalCents: 462000 };
  for (const reversed of [false, true]) {
    if (reversed) {
      catalog.configurations.reverse();
      catalog.offers.reverse();
      for (const offer of catalog.offers) offer.affiliate = !offer.affiliate;
    }
    const { scope, submission } = guidedBinding();
    submission.request.budgetCents = 500000;
    const home = await showcase(submission.request, new URLSearchParams());
    if (home.status !== "available") throw new Error("Vitrine indisponível.");
    expect(
      home.cards.find(({ label }) => label === "Equilibrada"),
    ).toMatchObject(expected);
    await expect(consult(scope, submission)).resolves.toMatchObject({
      status: "recommended",
      configuration: expected,
    });
  }
});

it.each([false, true])(
  "não recria a tentativa vencida mesmo com sessão ativa (%s)",
  async (keepSession) => {
    const { scope, submission, scenario } = guidedBinding();
    const start = catalogClock().getTime();
    let time = start;
    const clock = () => new Date(time);
    const load = vi.fn(async () => createCatalog());
    const consult = createGuidedConsultationAction(
      () => ({ load, clock: catalogClock }),
      createGuidedQuoteStore(clock),
      clock,
    );
    await expect(consult(scope, submission, scenario)).resolves.toMatchObject({
      status: "recommended",
    });
    if (keepSession) {
      time += 1;
      await consult(scope, guidedBinding().submission, scenario);
    }
    time = start + 24 * 60 * 60 * 1000;
    load.mockClear();
    await expect(
      consult(scope, submission, scenario, { restoring: true }),
    ).resolves.toEqual({ status: "error", reason: "rejected" });
    expect(load).not.toHaveBeenCalled();
  },
);

it("mantém a mesma GPU e o mesmo preço na Equilibrada, no Guiado e no Radar", async () => {
  const { scope, scenario, submission } = guidedBinding();
  submission.request.budgetCents = 500000;
  const home = await previewShowcase(submission.request);
  const guided = await consultGuidedSetup(scope, submission, scenario);
  const radar = await readRadar("all", "full-radar");
  if (
    home.status !== "available" ||
    guided.status !== "recommended" ||
    radar.status !== "available"
  )
    throw new Error("Consulta indisponível.");
  const tower = { id: "torre-b", revision: 1, totalCents: 462000 };
  const item = { quantity: 1, subtotalCents: 72000 };
  const offer = {
    pixCents: 72000,
    checkedAt: "2026-12-13T14:00:00Z",
    store: "Loja A (simulação)",
  };
  const balanced = home.cards.find(({ label }) => label === "Equilibrada");
  expect(balanced).toMatchObject(tower);
  expect(
    balanced?.items.find(({ model }) => model.id === "video-b"),
  ).toMatchObject(item);
  expect(guided.configuration).toMatchObject(tower);
  expect(
    guided.configuration.items.find(({ id }) => id === "video-b"),
  ).toMatchObject({ ...item, offers: [offer] });
  expect(radar.cards.find(({ model }) => model.id === "video-b")).toMatchObject(
    { offer: { ...offer, id: "oferta-video-b" } },
  );
  expect(JSON.stringify([home, guided, radar])).not.toContain("loja-a.example");
});

it("mantém somente modelo e quantidade no item público da vitrine", async () => {
  const { submission } = guidedBinding();
  const home = await readShowcase(submission.request, new URLSearchParams());
  if (home.status !== "available") throw new Error("Vitrine indisponível.");
  for (const { items } of home.cards)
    for (const item of items)
      expect(item).toEqual({ model: item.model, quantity: item.quantity });
});
