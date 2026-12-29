import { sellerIdSchema } from "@/features/catalog/sellers";
import { guidedDesktopCatalog } from "@/server/catalog/development-source";
import { expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "../../../mocks/catalog";
import {
  consultGuidedSetup,
  createGuidedConsultationAction,
} from "./consultation.server";
import { createGuidedQuoteStore } from "../reconfirmation/reconfirmation.server";
import { validateConsultationResponse } from "./consultation-response";
import {
  guidedConsultationResultSchema,
  type GuidedDemoScenario,
  type GuidedSubmission,
} from "../schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

it.each([
  ["cotidiano", "torre-a", 442_000],
  ["multitarefa", "torre-b", 462_000],
] as const)(
  "recomenda por peças para %s no teto exato e rejeita a resposta para outro perfil",
  async (workload, id, budgetCents) => {
    const request = { purpose: "study-work", workload, budgetCents } as const;
    const result = await consultGuidedSetup(crypto.randomUUID(), {
      attemptId: crypto.randomUUID(),
      request,
    });
    expect(result).toMatchObject({
      status: "recommended",
      configuration: {
        id,
        revision: 1,
        totalCents: budgetCents,
        evidence: {
          purpose: "study-work",
          workload,
          reference: { simulated: true },
        },
      },
    });
    if (result.status !== "recommended")
      throw new Error("Recomendação ausente");
    const { evidence, items } = result.configuration;
    expect(items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "memory", quantity: 2 }),
        expect.objectContaining({ id: "storage", quantity: 1 }),
      ]),
    );
    expect(evidence.rationale).toMatch(/16 GB/);
    expect(evidence.rationale).toMatch(/1 TB/);
    expect(validateConsultationResponse(result, request)).toEqual(result);
    const otherRequest = {
      ...request,
      workload: workload === "cotidiano" ? "multitarefa" : "cotidiano",
    } as const;
    expect(validateConsultationResponse(result, otherRequest)).toEqual({
      status: "error",
      reason: "invalid-response",
    });
  },
);

it.each([
  [
    "available",
    { status: "over-budget", minimumCents: 462_000, missingCents: 1 },
  ],
  ["single-build", { status: "unavailable", reason: "no-profile-evidence" }],
  [
    "composicao-detalhada",
    { status: "unavailable", reason: "no-profile-evidence" },
  ],
  ["out-of-stock", { status: "unavailable", reason: "no-complete-offers" }],
  ["servico-indisponivel", { status: "error", reason: "service-unavailable" }],
] as const)(
  "distingue o limite de Multitarefa, a falta de cobertura e as falhas · %s",
  async (scenario, expected) => {
    const result = await consultGuidedSetup(
      crypto.randomUUID(),
      {
        attemptId: crypto.randomUUID(),
        request: {
          purpose: "study-work",
          workload: "multitarefa",
          budgetCents: 461_999,
        },
      },
      scenario,
    );
    const { choice, ...parts } = result;
    expect(parts).toEqual(expected);
    if (expected.status !== "error")
      expect(choice?.desktop.status).toBe("unavailable");
  },
);

it("devolve a composição, os valores no PIX e as referências editoriais públicas", async () => {
  const result = await consultGuidedSetup("escopo-privado", {
    attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 442000,
    },
  });

  expect(result).toMatchObject({
    status: "recommended",
    configuration: {
      id: "torre-a",
      name: "Torre A (simulação)",
      revision: 1,
      totalCents: 442000,
      evidence: {
        reference: { simulated: true },
        benchmark: { metric: "average-fps", reference: { simulated: true } },
      },
      items: [
        {
          name: "Processador A · 4 núcleos",
          id: "cpu",
          role: "cpu",
          quantity: 1,
          included: ["graphics", "cooling"],
          subtotalCents: 102000,
        },
        {
          name: "Placa-mãe B",
          id: "motherboard",
          role: "motherboard",
          quantity: 1,
          included: [],
          subtotalCents: 82000,
        },
        {
          name: "Módulo DDR4 · 8 GB",
          id: "memory",
          role: "memory",
          quantity: 2,
          included: [],
          subtotalCents: 56000,
        },
        {
          name: "SSD NVMe · 1 TB",
          id: "storage",
          role: "storage",
          quantity: 1,
          included: [],
          subtotalCents: 65000,
        },
        {
          name: "Fonte E",
          id: "powerSupply",
          role: "powerSupply",
          quantity: 1,
          included: [],
          subtotalCents: 76000,
        },
        {
          name: "Gabinete F",
          id: "case",
          role: "case",
          quantity: 1,
          included: [],
          subtotalCents: 61000,
        },
      ],
    },
  });
  expect(JSON.stringify(result)).not.toContain("https://");
});

it("rejeita subtotais divergentes ou fora do intervalo seguro", async () => {
  const result = await consultGuidedSetup("escopo-validacao", {
    attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 442000,
    },
  });

  if (result.status !== "recommended")
    throw new Error("Torre de teste ausente.");
  for (const subtotalCents of [102001, Number.MAX_SAFE_INTEGER]) {
    const invalid = {
      ...result,
      configuration: {
        ...result.configuration,
        items: result.configuration.items.map((item, i) =>
          i === 0 ? { ...item, subtotalCents } : item,
        ),
      },
    };
    expect(guidedConsultationResultSchema.safeParse(invalid).success).toBe(
      false,
    );
  }
});

it("mantém a ordem das categorias, os modelos distintos e a quantidade exata dos kits", async () => {
  const result = await consultGuidedSetup(
    "escopo-composicao",
    {
      attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
      request: {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 1234568374815,
      },
    },
    "composicao-detalhada",
  );

  if (result.status !== "recommended")
    throw new Error("Torre de teste ausente.");
  const { items, totalCents } = result.configuration;
  expect(items.map((item) => item.role)).toEqual([
    "cpu",
    "graphics",
    "motherboard",
    "memory",
    "memory",
    "storage",
    "powerSupply",
    "case",
    "cooling",
  ]);
  expect(items.filter((item) => item.role === "memory")).toMatchObject([
    {
      id: "memory",
      name: "Módulo DDR4 · 8 GB",
      role: "memory",
      included: [],
      quantity: 2,
      subtotalCents: 56000,
    },
    {
      id: "memory-kit",
      name: "Kit DDR4 · 16 GB",
      role: "memory",
      included: [],
      quantity: 1,
      unitsPerKit: 2,
      subtotalCents: 12345,
    },
  ]);
  expect(totalCents).toBe(1234568374814);
});

it("compara ofertas válidas da quantidade exata e desempata sem usar a comissão", async () => {
  const result = await consultGuidedSetup(
    "escopo-comparacao",
    {
      attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
      request: {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450000,
      },
    },
    "comparacao-ofertas",
  );

  if (result.status !== "recommended")
    throw new Error("Torre de teste ausente.");
  const memory = result.configuration.items.find(
    (item) => item.id === "memory",
  );
  expect(memory).toMatchObject({
    quantity: 2,
    subtotalCents: 56000,
    offers: [
      {
        store: "Loja B (simulação)",
        pixCents: 56000,
        affiliate: true,
        checkedAt: "2026-12-13T14:30:00Z",
      },
      {
        store: "Loja C (simulação)",
        pixCents: 56000,
        affiliate: false,
        checkedAt: "2026-12-13T14:30:00Z",
      },
      {
        store: "Loja A (simulação)",
        pixCents: 56000,
        affiliate: false,
        checkedAt: "2026-12-13T14:00:00Z",
      },
      {
        store: "Loja D (simulação)",
        seller: "Parceiro D",
        fulfilledBy: "platform",
        pixCents: 58000,
        affiliate: false,
        checkedAt: "2026-12-13T14:00:00Z",
      },
    ],
  });
  expect(result.configuration.totalCents).toBe(442000);
  expect(JSON.stringify(result)).not.toContain("https://");
});

const oneDayMs = 24 * 60 * 60 * 1000;
const attemptIdFor = (index: number) =>
  `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

const baseSubmission: GuidedSubmission = {
  attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
  request: {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  },
};

it("rejeita scope vazio, cenário inválido e submission inválida antes de consultar a fonte", async () => {
  const load = vi.fn(async () => createCatalog());
  const consult = createGuidedConsultationAction(
    () => ({ load, clock: catalogClock }),
    createGuidedQuoteStore(catalogClock),
    catalogClock,
  );

  await expect(consult("", baseSubmission, "available")).resolves.toEqual({
    status: "error",
    reason: "rejected",
  });
  await expect(
    consult(
      "escopo-invalido",
      baseSubmission,
      "cenario-desconhecido" as GuidedDemoScenario,
    ),
  ).resolves.toEqual({
    status: "error",
    reason: "rejected",
  });
  await expect(
    consult(
      "escopo-invalido",
      { ...baseSubmission, attemptId: "nao-e-uuid" },
      "available",
    ),
  ).resolves.toEqual({
    status: "error",
    reason: "rejected",
  });
  expect(load).not.toHaveBeenCalled();
});

it("isola sessões por cenário e por instância, e rejeita restauração de sessão ausente ou vencida por lastReadAt", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const clock = () => new Date(now);
  const load = vi.fn(async () => createCatalog("single"));
  const makeAction = () =>
    createGuidedConsultationAction(
      () => ({ load, clock: catalogClock }),
      createGuidedQuoteStore(clock),
      clock,
    );

  const actionA = makeAction();
  const actionB = makeAction();

  // Restauração sem sessão existente é rejeitada sem acionar a fonte.
  await expect(
    actionA("escopo-1", baseSubmission, "available", { restoring: true }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });
  expect(load).not.toHaveBeenCalled();

  await expect(
    actionA("escopo-1", baseSubmission, "available"),
  ).resolves.toMatchObject({ status: "recommended" });

  // Mesmo scope e mesmo attemptId com cenário diferente formam sessão separada.
  await expect(
    actionA("escopo-1", baseSubmission, "comparacao-ofertas", {
      restoring: true,
    }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });
  await expect(
    actionA(
      "escopo-1",
      {
        ...baseSubmission,
        request: { ...baseSubmission.request, budgetCents: 500000 },
      },
      "comparacao-ofertas",
    ),
  ).resolves.toMatchObject({ status: "recommended" });

  // Outra instância da factory não compartilha sessões.
  await expect(
    actionB("escopo-1", baseSubmission, "available", { restoring: true }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });

  // Limite exato de expiração da sessão por lastReadAt (24h - 1ms válida; 24h expirada).
  now = start + oneDayMs - 1;
  await expect(
    actionA("escopo-1", baseSubmission, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });

  // A leitura anterior atualizou lastReadAt, mas a tentativa original expira no instante seguinte.
  now = start + oneDayMs;
  await expect(
    actionA("escopo-1", baseSubmission, "available", { restoring: true }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });

  // Nova tentativa em outra sessão expira a sessão inteira quando lastReadAt + 24h <= now.
  const freshStart = now;
  const freshSub = { ...baseSubmission, attemptId: attemptIdFor(1) };
  await expect(
    actionB("escopo-2", freshSub, "available"),
  ).resolves.toMatchObject({ status: "recommended" });
  now = freshStart + oneDayMs;
  await expect(
    actionB("escopo-2", freshSub, "available", { restoring: true }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });
});

it("não registra cotação para resultados não recomendados, expiração durante a leitura ou cancelamento", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const clock = () => new Date(now);
  const quotes = createGuidedQuoteStore(clock);
  const remember = vi.spyOn(quotes, "remember");

  const pending = Promise.withResolvers<unknown>();
  let hold = false;
  const consult = createGuidedConsultationAction(
    () => ({
      load: async () => {
        if (hold) return pending.promise;
        return createCatalog("single");
      },
      clock: catalogClock,
    }),
    quotes,
    clock,
    guidedDesktopCatalog,
  );

  // Resultado over-budget não registra cotação.
  await expect(
    consult("escopo-naorecomendado", {
      attemptId: attemptIdFor(2),
      request: { ...baseSubmission.request, budgetCents: 441999 },
    }),
  ).resolves.toEqual({
    choice: expect.objectContaining({
      status: "both-over-budget",
      desktop: {
        status: "over-budget",
        minimumCents: 475000,
        missingCents: 33001,
      },
    }),
    status: "over-budget",
    minimumCents: 442000,
    missingCents: 1,
  });
  expect(remember).not.toHaveBeenCalled();

  // Expiração durante a leitura retorna rejected e não registra cotação.
  hold = true;
  const expiring = consult("escopo-expira", {
    ...baseSubmission,
    attemptId: attemptIdFor(3),
  });
  await Promise.resolve();
  now = start + oneDayMs;
  pending.resolve(createCatalog("single"));
  await expect(expiring).resolves.toEqual({
    status: "error",
    reason: "rejected",
  });
  expect(remember).not.toHaveBeenCalled();

  // Cancelamento durante a leitura não registra cotação.
  const abortedRead = Promise.withResolvers<unknown>();
  const consultAbort = createGuidedConsultationAction(
    () => ({
      load: () => abortedRead.promise,
      clock: catalogClock,
    }),
    quotes,
    () => new Date(start),
  );
  const controller = new AbortController();
  const canceled = consultAbort(
    "escopo-cancelado",
    { ...baseSubmission, attemptId: attemptIdFor(4) },
    "available",
    { signal: controller.signal },
  );
  await Promise.resolve();
  controller.abort();
  abortedRead.resolve(createCatalog("single"));
  await expect(canceled).resolves.toEqual({
    status: "error",
    reason: "invalid-response",
  });
  expect(remember).not.toHaveBeenCalled();
});

it("remove a primeira sessão ociosa na ordem de inserção, preserva a segunda ociosa e pendentes, e decrementa pending após falha", async () => {
  const firstPending = Promise.withResolvers<unknown>();
  const othersPending = Promise.withResolvers<unknown>();
  const catalog = createCatalog("single");
  let callIndex = 0;
  const consult = createGuidedConsultationAction(
    () => ({
      load: async () => {
        const current = ++callIndex;
        if (current === 1) return firstPending.promise;
        if (current === 2) throw new Error("Falha simulada na sessão 1");
        if (current === 3) return catalog;
        if (current <= 128) return othersPending.promise;
        return catalog;
      },
      clock: catalogClock,
    }),
    createGuidedQuoteStore(catalogClock),
    catalogClock,
  );

  // Sessão 0: pendente. Sessão 1: falha e fica ociosa (1ª elegível). Sessão 2: conclui e fica ociosa (2ª elegível).
  const sub0 = { ...baseSubmission, attemptId: attemptIdFor(10) };
  const sub1 = { ...baseSubmission, attemptId: attemptIdFor(11) };
  const sub2 = { ...baseSubmission, attemptId: attemptIdFor(12) };
  const s0 = consult("sessao-0", sub0);
  await expect(consult("sessao-1", sub1)).resolves.toEqual({
    status: "error",
    reason: "service-unavailable",
  });
  await expect(consult("sessao-2", sub2)).resolves.toMatchObject({
    status: "recommended",
  });

  // Sessões 3..127: pendentes (total 128 sessões: 126 pendentes + 2 ociosas).
  const rest = Array.from({ length: 125 }, (_, i) =>
    consult(`sessao-${i + 3}`, {
      ...baseSubmission,
      attemptId: attemptIdFor(13 + i),
    }),
  );

  // A 129ª sessão remove somente sessao-1 (primeira elegível), preservando sessao-0 e sessao-2.
  const sub128 = { ...baseSubmission, attemptId: attemptIdFor(200) };
  await expect(consult("sessao-128", sub128)).resolves.toMatchObject({
    status: "recommended",
  });

  // Restaurar sessão ausente rejeita sem criar sessão nem descartar uma sessão válida.
  await expect(
    consult("sessao-1", sub1, "available", { restoring: true }),
  ).resolves.toEqual({ status: "error", reason: "rejected" });
  await expect(
    consult("sessao-2", sub2, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });
  await expect(
    consult("sessao-128", sub128, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });
  firstPending.resolve(catalog);
  await expect(s0).resolves.toMatchObject({ status: "recommended" });
  await expect(
    consult("sessao-0", sub0, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });

  othersPending.resolve(catalog);
  const restResults = await Promise.all(rest);
  expect(restResults.every((r) => r.status === "recommended")).toBe(true);
});

it("remove sessões expiradas por lastReadAt antes do descarte por capacidade, preservando sessão mais antiga renovada", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const clock = () => new Date(now);
  const catalog = createCatalog("single");
  const pendingReads = Promise.withResolvers<unknown>();
  let hold = false;
  const consult = createGuidedConsultationAction(
    () => ({
      load: () => (hold ? pendingReads.promise : Promise.resolve(catalog)),
      clock: catalogClock,
    }),
    createGuidedQuoteStore(clock),
    clock,
  );

  // Posição 0: sessao-renovada. Posição 1: sessao-expirada. Ambas criadas em t = start.
  const renewedInitial = { ...baseSubmission, attemptId: attemptIdFor(300) };
  const expiredSub = { ...baseSubmission, attemptId: attemptIdFor(301) };
  await expect(
    consult("sessao-renovada", renewedInitial),
  ).resolves.toMatchObject({ status: "recommended" });
  await expect(consult("sessao-expirada", expiredSub)).resolves.toMatchObject({
    status: "recommended",
  });

  // Em t = start + 12h, renova lastReadAt da sessão da posição 0 com uma tentativa válida até start + 36h.
  now = start + oneDayMs / 2;
  const renewedRecent = { ...baseSubmission, attemptId: attemptIdFor(302) };
  await expect(
    consult("sessao-renovada", renewedRecent),
  ).resolves.toMatchObject({ status: "recommended" });

  // Ocupa as 126 vagas restantes (posições 2..127) com sessões pendentes.
  hold = true;
  const pendingSessions = Array.from({ length: 126 }, (_, i) =>
    consult(`sessao-pendente-${i}`, {
      ...baseSubmission,
      attemptId: attemptIdFor(310 + i),
    }),
  );

  // Em t = start + 24h, sessao-expirada vence por lastReadAt, mas sessao-renovada segue válida.
  now = start + oneDayMs;
  hold = false;
  await expect(
    consult("sessao-nova", { ...baseSubmission, attemptId: attemptIdFor(500) }),
  ).resolves.toMatchObject({ status: "recommended" });

  // Como a limpeza removeu sessao-expirada, a capacidade não descartou sessao-renovada (posição 0).
  await expect(
    consult("sessao-renovada", renewedRecent, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });

  pendingReads.resolve(catalog);
  const results = await Promise.all(pendingSessions);
  expect(results.every((r) => r.status === "recommended")).toBe(true);
});

it("recusa a 129ª sessão com service-unavailable quando todas as 128 estão pendentes e admite após liberar uma vaga", async () => {
  const firstPending = Promise.withResolvers<unknown>();
  const othersPending = Promise.withResolvers<unknown>();
  const catalog = createCatalog("single");
  const sub0 = { ...baseSubmission, attemptId: attemptIdFor(600) };
  const sub128 = { ...baseSubmission, attemptId: attemptIdFor(800) };
  let calls = 0;
  let admitNext = false;
  const consult = createGuidedConsultationAction(
    () => ({
      load: () => {
        if (admitNext) return Promise.resolve(catalog);
        const current = ++calls;
        if (current === 1) return firstPending.promise;
        if (current <= 128) return othersPending.promise;
        return Promise.resolve(catalog);
      },
      clock: catalogClock,
    }),
    createGuidedQuoteStore(catalogClock),
    catalogClock,
  );

  const s0 = consult("lotada-0", sub0);
  const others = Array.from({ length: 127 }, (_, i) =>
    consult(`lotada-${i + 1}`, {
      ...baseSubmission,
      attemptId: attemptIdFor(601 + i),
    }),
  );

  await expect(consult("lotada-128", sub128)).resolves.toEqual({
    status: "error",
    reason: "service-unavailable",
  });

  // Libera apenas a 1ª sessão: ela conclui, permanece restaurável e agora libera vaga para a 129ª.
  firstPending.resolve(catalog);
  await expect(s0).resolves.toMatchObject({ status: "recommended" });
  await expect(
    consult("lotada-0", sub0, "available", { restoring: true }),
  ).resolves.toMatchObject({ status: "recommended" });
  admitNext = true;
  await expect(consult("lotada-128", sub128)).resolves.toMatchObject({
    status: "recommended",
  });

  othersPending.resolve(catalog);
  const otherResults = await Promise.all(others);
  expect(otherResults.every((r) => r.status === "recommended")).toBe(true);
});

it("propaga exceção inesperada do relógio durante a aquisição da sessão", async () => {
  const load = vi.fn(async () => createCatalog("single"));
  const consult = createGuidedConsultationAction(
    () => ({ load, clock: catalogClock }),
    createGuidedQuoteStore(catalogClock),
    () => {
      throw new Error("Relógio indisponível na aquisição");
    },
  );

  await expect(
    consult("escopo-relogio", baseSubmission, "available"),
  ).rejects.toThrow("Relógio indisponível na aquisição");
  expect(load).not.toHaveBeenCalled();
});

it("compara no mesmo teto, protege a tentativa e não expõe os dados internos da oferta do PC", async () => {
  const scope = crypto.randomUUID();
  const submission = {
    attemptId: crypto.randomUUID(),
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 475_000,
    },
  } as const;
  const result = await consultGuidedSetup(scope, submission);
  expect(result).toMatchObject({
    status: "recommended",
    choice: {
      preference: "compare",
      primaryModality: "desktop",
      alternativeModality: "parts",
      desktop: {
        status: "recommended",
        desktop: {
          id: "atlas-g",
          pixCents: 475_000,
          offer: {
            affiliate: false,
            checkedAt: expect.any(String),
            directSale: expect.any(Boolean),
            fulfilledBy: expect.stringMatching(/^(seller|platform)$/),
          },
        },
      },
    },
  });
  const failure = { status: "error", reason: "invalid-response" };
  expect(
    validateConsultationResponse(result, {
      ...submission.request,
      preference: "parts",
    }),
  ).toEqual(failure);
  if (result.choice?.desktop.status !== "recommended")
    throw new Error("PC ausente");
  const desktop = result.choice.desktop.desktop;
  for (const invalid of [
    { ...desktop, requiresInternalInstallation: true },
    { ...desktop, pixCents: 475001 },
    { ...desktop, profile: { ...desktop.profile, game: "valorant" } },
  ]) {
    expect(
      validateConsultationResponse(
        {
          ...result,
          choice: {
            ...result.choice,
            desktop: { status: "recommended", desktop: invalid },
          },
        },
        submission.request,
      ),
    ).toEqual(failure);
  }
  expect(JSON.stringify(result.choice)).not.toMatch(
    /https?:|destination|modelId|sellerId|storeId/,
  );
  expect(
    await consultGuidedSetup(scope, {
      ...submission,
      request: { ...submission.request, preference: "parts" },
    }),
  ).toEqual({ status: "error", reason: "rejected" });
});

it("filtra instalação pendente antes de oferecer o PC pronto e isola falha do montado", async () => {
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 475000,
    preference: "desktop",
  } as const;
  async function read(scenario: GuidedDemoScenario, readyOnly: boolean) {
    return consultGuidedSetup(
      crypto.randomUUID(),
      { attemptId: crypto.randomUUID(), request: { ...request, readyOnly } },
      scenario,
    );
  }
  expect((await read("montagem-parcial", false)).choice?.desktop).toMatchObject(
    { status: "recommended", desktop: { requiresInternalInstallation: true } },
  );
  expect((await read("montagem-parcial", true)).choice).toMatchObject({
    requiresUserChoiceForAlternative: true,
    desktop: { status: "unavailable" },
  });
  expect(await read("falha-montado", false)).toMatchObject({
    status: "recommended",
    choice: { desktop: { status: "error" }, alternativeModality: "parts" },
  });
});

it("repete a leitura do PC após falha parcial na mesma tentativa", async () => {
  const scope = crypto.randomUUID();
  const submission = {
    attemptId: crypto.randomUUID(),
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 475000,
      preference: "desktop",
    },
  } as const;
  const read = () => consultGuidedSetup(scope, submission, "falha-montado");
  expect((await read()).choice?.desktop.status).toBe("error");
  expect((await read()).choice?.desktop.status).toBe("recommended");
});

it("compara preços da mesma tentativa sem expor o catálogo", async () => {
  const result = await consultGuidedSetup(
    crypto.randomUUID(),
    {
      attemptId: crypto.randomUUID(),
      request: {
        game: "cs2",
        resolution: "1080p",
        priority: "fluidez",
        budgetCents: 475000,
      },
    },
    "comparar-compras",
  );
  expect(result).toMatchObject({
    status: "recommended",
    configuration: { totalCents: 422000 },
    choice: {
      desktop: { desktop: { pixCents: 449000 } },
      comparison: {
        level: "goal",
        system: expect.stringContaining("licença incluída"),
      },
    },
  });
  expect(JSON.stringify(result.choice)).not.toMatch(/modelId|https?:/);
});

it("distingue homônimos da mesma loja e agrupa ofertas do mesmo vendedor", async () => {
  const catalog = createCatalog();
  const memory = catalog.offers.find((item) => item.id === "oferta-memory");
  const store = catalog.stores.find((item) => item.id === memory?.storeId);
  const seller = store?.sellers.find((item) => item.id === memory?.sellerId);
  if (!memory || !store || !seller) throw new Error("Vendedor ausente");
  memory.sellerId = sellerIdSchema.parse("outro");
  store.sellers.push({ ...seller, id: memory.sellerId, isPlatform: false });
  const clock = () => new Date();
  const read = createGuidedConsultationAction(
    () => ({ load: async () => catalog, clock: catalogClock }),
    createGuidedQuoteStore(clock),
    clock,
  );
  const result = await read("homonimos", {
    attemptId: crypto.randomUUID(),
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 442000,
    },
  });
  if (result.status !== "recommended") throw new Error("Peças ausentes");
  const offers = result.configuration.items.map((item) => item.offers[0]);
  expect(new Set(offers.map((offer) => offer.seller)).size).toBe(1);
  expect(new Set(offers.map((offer) => offer.sellerKey)).size).toBe(2);
});

it("emite a referência do conjunto mesmo sem ofertas de peças", async () => {
  const catalog = createCatalog();
  catalog.offers = [];
  const read = createGuidedConsultationAction(
    () => ({ load: async () => catalog, clock: catalogClock }),
    createGuidedQuoteStore(catalogClock),
    catalogClock,
    guidedDesktopCatalog,
  );
  const result = await read(crypto.randomUUID(), {
    attemptId: crypto.randomUUID(),
    request: {
      game: "cs2",
      resolution: "1080p",
      priority: "fluidez",
      budgetCents: 475000,
    },
  });
  expect(result).toMatchObject({
    status: "unavailable",
    choice: {
      desktop: {
        status: "recommended",
        desktop: { id: "atlas-g", revisionToken: expect.any(String) },
      },
    },
  });
});
