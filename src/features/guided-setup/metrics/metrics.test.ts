import { describe, expect, it } from "vitest";
import {
  createGuidedMetrics,
  guidedMetricsSummarySchema,
  type GuidedMetricsEvent,
} from "./metrics";
import { costChange, priceBand } from "./metrics-schemas";

const initialTime = "2026-06-15T15:00:00.000Z";
const dayMs = 24 * 60 * 60 * 1000;

function attemptId(index: number) {
  return "00000000-0000-4000-8000-" + String(index).padStart(12, "0");
}

function simulation() {
  let now = new Date(initialTime);
  const metrics = createGuidedMetrics({ now: () => now });
  const start = (
    index: number,
    overrides: Partial<
      Pick<
        Extract<GuidedMetricsEvent, { type: "started"; game: string }>,
        "game" | "priority" | "confirmedAt"
      >
    > = {},
  ) =>
    metrics.record({
      type: "started",
      attemptId: attemptId(index),
      game: "cs2",
      priority: "fluidez",
      ...overrides,
    });
  const present = (
    index: number,
    result: Extract<GuidedMetricsEvent, { type: "presented" }>["result"],
  ) =>
    metrics.record({ type: "presented", attemptId: attemptId(index), result });
  const exit = (index: number) =>
    metrics.record({ type: "exited", attemptId: attemptId(index) });
  const elapse = (duration: number) => {
    now = new Date(now.getTime() + duration);
  };
  const advanceTo = (instant: string) => {
    now = new Date(instant);
  };
  return { metrics, start, present, exit, elapse, advanceTo };
}

describe("métricas do Modo Guiado", () => {
  it("reproduz dez tentativas com as duas ausências comerciais e duas saídas únicas", () => {
    const { metrics, start, present, exit } = simulation();
    for (let index = 0; index < 10; index++) {
      start(index);
      present(
        index,
        index < 6 ? "recommended" : index < 9 ? "over-budget" : "unavailable",
      );
    }

    start(0);
    present(0, "recommended");
    exit(0);
    exit(0);
    exit(1);

    expect(metrics.summarize("today").total).toMatchObject({
      attempts: 10,
      recommendations: 6,
      overBudget: 3,
      unavailable: 1,
      commercialResults: 10,
      exits: 2,
      coverageRate: 0.6,
      exitRate: 1 / 3,
      technicalFailureRate: 0,
    });
  });
});

describe("classificação e diagnósticos", () => {
  it("reproduz as taxas para 100 tentativas com cinco falhas definitivas", () => {
    const { metrics, start, present, exit, elapse } = simulation();
    for (let index = 0; index < 100; index++) {
      start(index);
      const result =
        index < 60
          ? "recommended"
          : index < 85
            ? "over-budget"
            : index < 95
              ? "unavailable"
              : "error";
      present(index, result);
      if (index < 18) exit(index);
    }
    elapse(dayMs);
    const { total } = metrics.summarize("all");
    expect(total).toMatchObject({
      attempts: 100,
      recommendations: 60,
      overBudget: 25,
      unavailable: 10,
      commercialResults: 95,
      recoverableErrors: 0,
      technicalFailures: 5,
      exits: 18,
      exitRate: 0.3,
      technicalFailureRate: 0.05,
    });
    expect(total.coverageRate).toBeCloseTo(0.632, 3);
  });

  it("ignora a resposta tardia de CS2 e atribui a recomendação a Valorant", () => {
    const { metrics, start, present } = simulation();
    const interrupt = () =>
      metrics.record({ type: "interrupted", attemptId: attemptId(0) });
    start(0);
    start(1, { game: "valorant", priority: "qualidade" });
    interrupt();
    present(1, "recommended");
    expect(present(0, "recommended")).toBe(false);
    expect(metrics.summarize("today")).toMatchObject({
      total: {
        attempts: 2,
        interrupted: 1,
        recommendations: 1,
        commercialResults: 1,
        coverageRate: 1,
        technicalFailures: 0,
      },
      profiles: [
        {
          game: "cs2",
          priority: "fluidez",
          attempts: 1,
          interrupted: 1,
          coverageRate: null,
        },
        { game: "cs2", priority: "qualidade", attempts: 0 },
        { game: "valorant", priority: "fluidez", attempts: 0 },
        {
          game: "valorant",
          priority: "qualidade",
          attempts: 1,
          recommendations: 1,
          coverageRate: 1,
        },
        { purpose: "study-work", workload: "cotidiano", attempts: 0 },
        { purpose: "study-work", workload: "multitarefa", attempts: 0 },
      ],
    });
  });

  it("preserva erro informado no fechamento e recupera até um milissegundo antes das 24 horas", () => {
    const { metrics, start, present, elapse } = simulation();
    start(0);
    start(1);
    present(0, "error");
    present(1, "error");
    metrics.record({ type: "interrupted", attemptId: attemptId(1) });
    elapse(dayMs - 1);

    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 2,
      recoverableErrors: 2,
      technicalFailures: 0,
      technicalFailureRate: null,
    });
    expect(present(0, "recommended")).toBe(true);
    elapse(1);
    expect(present(1, "recommended")).toBe(false);
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 2,
      recommendations: 1,
      recoverableErrors: 0,
      technicalFailures: 1,
      technicalFailureRate: 0.5,
    });
  });

  it("conta uma nova consulta explícita e preserva o primeiro resultado de cada tentativa", () => {
    const { metrics, start, present } = simulation();
    start(0);
    present(0, "unavailable");
    expect(present(0, "recommended")).toBe(false);
    start(1);
    present(1, "recommended");
    expect(present(1, "over-budget")).toBe(false);
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 2,
      unavailable: 1,
      overBudget: 0,
      recommendations: 1,
    });
  });

  it("registra motivos da interrupção sem classificá-los como saídas ou falhas técnicas", () => {
    const { metrics, start, present, exit } = simulation();
    const block = (
      reason: Extract<GuidedMetricsEvent, { type: "blocked" }>["reason"],
    ) => metrics.record({ type: "blocked", attemptId: attemptId(0), reason });
    start(0);
    expect(block("expired")).toBe(false);
    present(0, "recommended");
    block("expired");
    block("over-budget");
    block("reconfirmation");
    block("seller");
    block("delivery");
    block("popup");
    expect(metrics.summarize("all").total).toMatchObject({
      exits: 0,
      recommendations: 1,
      technicalFailures: 0,
      exitDiagnostics: {
        expired: 1,
        "over-budget": 1,
        reconfirmation: 1,
        seller: 1,
        delivery: 1,
        popup: 1,
      },
    });
    exit(0);
    block("price");
    exit(0);
    expect(metrics.summarize("all").total).toMatchObject({
      exits: 1,
      exitRate: 1,
      exitDiagnostics: { price: 1, expired: 1 },
    });
  });
});

describe("períodos e retenção", () => {
  it("agrupa pelo dia da confirmação em Brasília e inclui hoje nos últimos 7 e 30 dias", () => {
    const { metrics, start, present, elapse } = simulation();
    start(0);
    elapse(12 * 60 * 60 * 1000 - 1);
    start(1);
    elapse(1);
    start(2);
    present(1, "recommended");

    expect(metrics.summarize("today").total).toMatchObject({
      attempts: 1,
      recommendations: 0,
    });
    expect(metrics.summarize("week").total).toMatchObject({
      attempts: 3,
      recommendations: 1,
    });
    elapse(6 * dayMs);
    expect(metrics.summarize("week").total.attempts).toBe(1);
    expect(metrics.summarize("month").total.attempts).toBe(3);
    elapse(23 * dayMs);
    expect(metrics.summarize("month").total.attempts).toBe(1);
    expect(metrics.summarize("all").total.attempts).toBe(3);
  });

  it("apaga o registro individual aos 30 dias e só mantém a contagem histórica", () => {
    const { metrics, start, present, exit, elapse } = simulation();
    start(0);
    present(0, "recommended");
    exit(0);
    metrics.record({
      type: "blocked",
      attemptId: attemptId(0),
      reason: "expired",
    });
    elapse(30 * dayMs - 1);
    expect(start(0)).toBe(false);
    elapse(1);
    expect(start(0)).toBe(true);
    expect(metrics.summarize("today").total).toMatchObject({
      attempts: 1,
      processing: 1,
    });
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 2,
      recommendations: 1,
      exits: 1,
      exitDiagnostics: { expired: 1 },
    });
  });

  it("remove o agregado no dia em Brasília em que completa 24 meses", () => {
    let now = new Date("2024-02-29T03:00:00.000Z");
    const metrics = createGuidedMetrics({ now: () => now });
    metrics.record({
      type: "started",
      attemptId: attemptId(0),
      game: "cs2",
      priority: "fluidez",
    });
    metrics.record({
      type: "presented",
      attemptId: attemptId(0),
      result: "error",
    });
    now = new Date("2026-02-28T02:59:59.999Z");
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 1,
      technicalFailures: 1,
    });
    now = new Date("2026-02-28T03:00:00.000Z");
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 0,
      coverageRate: null,
      exitRate: null,
      technicalFailureRate: null,
    });
  });

  it("mantém isolamento entre sessões e rejeita registros extras ou inválidos", () => {
    const first = simulation();
    const second = simulation();
    expect(
      first.metrics.record({
        type: "started",
        attemptId: attemptId(0),
        game: "cs2",
        priority: "fluidez",
        budgetCents: 450000,
      }),
    ).toBe(false);
    expect(
      first.metrics.record({
        type: "started",
        attemptId: "permanent-user-id",
        game: "cs2",
        priority: "fluidez",
      }),
    ).toBe(false);
    first.start(0);
    first.present(0, "recommended");
    expect(second.present(0, "recommended")).toBe(false);
    const summary = second.metrics.summarize("all");
    expect(guidedMetricsSummarySchema.safeParse(summary).success).toBe(true);
    expect(summary.total).toMatchObject({
      attempts: 0,
      coverageRate: null,
      exitRate: null,
      technicalFailureRate: null,
    });
  });
});

it("programa limpeza de sessões inativas e libera o último agregado sem nova consulta", () => {
  const now = new Date(initialTime);
  const simulation = createGuidedMetrics({ now: () => now });
  simulation.record({
    type: "started",
    attemptId: attemptId(1),
    game: "cs2",
    priority: "fluidez",
  });
  simulation.record({
    type: "presented",
    attemptId: attemptId(1),
    result: "recommended",
  });
  expect(simulation.cleanup()).toEqual({ individual: 1, days: 0 });
  now.setTime(now.getTime() + 30 * dayMs);
  expect(simulation.cleanup()).toEqual({ individual: 0, days: 1 });
  now.setTime(Date.parse("2028-06-15T03:00:00Z"));
  expect(simulation.cleanup()).toEqual({ individual: 0, days: 0 });
});

it("atribui um envio offline ao dia original em Brasília e não renova sua janela", () => {
  const confirmed = "2026-06-15T02:59:59.000Z";
  const now = new Date("2026-06-15T03:00:01.000Z");
  const metrics = createGuidedMetrics({ now: () => now });
  const id = attemptId(1);
  metrics.record({
    type: "started",
    attemptId: id,
    game: "cs2",
    priority: "fluidez",
    confirmedAt: confirmed,
  });
  metrics.record({ type: "presented", attemptId: id, result: "error" });
  expect(metrics.summarize("week").total.attempts).toBe(1);
  expect(metrics.summarize("today").total.attempts).toBe(0);
  now.setTime(Date.parse(confirmed) + dayMs);
  expect(metrics.summarize("all").total.technicalFailures).toBe(1);
});

it("a repetição de entrega da mesma interrupção não duplica o diagnóstico", () => {
  const { start, present, metrics } = simulation();
  start(1);
  present(1, "recommended");
  const blocked = {
    type: "blocked",
    attemptId: attemptId(1),
    reason: "reconfirmation",
    deliveryId: attemptId(5),
  };
  metrics.record(blocked);
  metrics.record(blocked);
  expect(metrics.summarize("today").total.exitDiagnostics.reconfirmation).toBe(
    1,
  );
  metrics.record({ ...blocked, deliveryId: attemptId(6) });
  expect(metrics.summarize("today").total.exitDiagnostics.reconfirmation).toBe(
    2,
  );
});

describe("confirmação recebida fora do horário original", () => {
  it("aceita o início até o último milissegundo e recusa outro com 24 horas completas", () => {
    const { metrics, start, present, elapse } = simulation();
    elapse(dayMs - 1);
    expect(start(1, { confirmedAt: initialTime })).toBe(true);
    expect(present(1, "error")).toBe(true);
    elapse(1);
    expect(start(2, { confirmedAt: initialTime })).toBe(false);
    expect(present(1, "recommended")).toBe(false);
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 1,
      technicalFailures: 1,
      processing: 0,
      technicalFailureRate: 1,
    });
    expect(metrics.nextCompactionAt()).toBe(
      Date.parse(initialTime) + 30 * dayMs,
    );
  });

  it("limita uma confirmação futura ao recebimento sem prolongar a recuperação", () => {
    const { metrics, start, present, elapse } = simulation();
    expect(start(1, { confirmedAt: "2026-06-16T15:00:00.000Z" })).toBe(true);
    expect(metrics.summarize("today").total.processing).toBe(1);
    expect(present(1, "error")).toBe(true);
    elapse(dayMs);
    expect(present(1, "recommended")).toBe(false);
    expect(metrics.summarize("all").total.technicalFailures).toBe(1);
  });
});

describe("compactação e expiração de tentativas", () => {
  it("compacta apenas o que venceu e agenda a próxima tentativa sem alterar as taxas", () => {
    const { metrics, start, present, exit, elapse } = simulation();
    expect(metrics.nextCompactionAt()).toBe(Infinity);
    start(0);
    present(0, "recommended");
    exit(0);
    elapse(dayMs);
    start(1);
    present(1, "over-budget");
    const before = metrics.summarize("all");
    expect(before.total).toMatchObject({
      attempts: 2,
      coverageRate: 0.5,
      exitRate: 1,
    });
    elapse(29 * dayMs);
    expect(metrics.cleanup()).toEqual({ individual: 1, days: 1 });
    expect(metrics.nextCompactionAt()).toBe(
      Date.parse(initialTime) + 31 * dayMs,
    );
    expect(metrics.summarize("all")).toEqual(before);
    elapse(dayMs);
    expect(metrics.cleanup()).toEqual({ individual: 0, days: 2 });
    expect(metrics.nextCompactionAt()).toBe(Infinity);
    expect(metrics.summarize("all")).toEqual(before);
  });

  it("expira só o dia mais antigo e mantém o próximo até a meia-noite de Brasília", () => {
    const { metrics, start, present, elapse, advanceTo } = simulation();
    start(0);
    present(0, "recommended");
    elapse(dayMs);
    start(1, { game: "valorant" });
    present(1, "unavailable");
    elapse(30 * dayMs);
    expect(metrics.cleanup()).toEqual({ individual: 0, days: 2 });
    advanceTo("2028-06-15T03:00:00Z");
    expect(metrics.summarize("all").total).toMatchObject({
      attempts: 1,
      recommendations: 0,
      unavailable: 1,
      coverageRate: 0,
      exitRate: null,
    });
    elapse(dayMs - 1);
    expect(metrics.cleanup()).toEqual({ individual: 0, days: 1 });
    elapse(1);
    expect(metrics.cleanup()).toEqual({ individual: 0, days: 0 });
  });

  it("descarta dados já vencidos sem criar um agregado após 24 meses de inatividade", () => {
    const { metrics, start, present, advanceTo } = simulation();
    start(1);
    present(1, "recommended");
    advanceTo("2028-06-15T03:00:00Z");
    expect(metrics.cleanup()).toEqual({ individual: 0, days: 0 });
    expect(metrics.nextCompactionAt()).toBe(Infinity);
    expect(metrics.summarize("all").total.attempts).toBe(0);
  });
});

describe("aceitação de eventos por tentativa", () => {
  it("recusa eventos fora de ordem e mantém o perfil original no reenvio do início", () => {
    const { metrics, start, present, exit } = simulation();
    const interrupt = { type: "interrupted", attemptId: attemptId(1) };
    expect(exit(1)).toBe(false);
    expect(metrics.record(interrupt)).toBe(false);
    expect(start(1)).toBe(true);
    const processing = metrics.summarize("all");
    expect(start(1, { game: "valorant", priority: "qualidade" })).toBe(false);
    expect(exit(1)).toBe(false);
    expect(metrics.summarize("all")).toEqual(processing);
    expect(metrics.record(interrupt)).toBe(true);
    const interrupted = metrics.summarize("all");
    expect(interrupted.total).toMatchObject({
      attempts: 1,
      interrupted: 1,
      processing: 0,
      commercialResults: 0,
    });
    expect(metrics.record(interrupt)).toBe(false);
    expect(present(1, "error")).toBe(false);
    expect(exit(1)).toBe(false);
    expect(metrics.summarize("all")).toEqual(interrupted);
  });

  it.each(["over-budget", "unavailable"] as const)(
    "fecha a recuperação com %s e recusa saídas e revisões tardias",
    (result) => {
      const { metrics, start, present, exit } = simulation();
      start(1);
      expect(present(1, "error")).toBe(true);
      expect(present(1, "error")).toBe(true);
      expect(metrics.summarize("all").total.recoverableErrors).toBe(1);
      expect(present(1, result)).toBe(true);
      const closed = metrics.summarize("all");
      expect(closed.total).toMatchObject({
        commercialResults: 1,
        recoverableErrors: 0,
        coverageRate: 0,
        exitRate: null,
        technicalFailureRate: 0,
      });
      expect(exit(1)).toBe(false);
      expect(present(1, "recommended")).toBe(false);
      expect(
        metrics.record({
          type: "blocked",
          attemptId: attemptId(1),
          reason: "price",
        }),
      ).toBe(false);
      expect(metrics.summarize("all")).toEqual(closed);
    },
  );

  it("deduplica uma entrega por tentativa e mantém diagnósticos após a saída única", () => {
    const { metrics, start, present, exit, elapse } = simulation();
    const block = (index: number, deliveryId: string) =>
      metrics.record({
        type: "blocked",
        attemptId: attemptId(index),
        reason: "price",
        deliveryId,
      });
    start(1);
    start(2, { game: "valorant", priority: "qualidade" });
    present(1, "recommended");
    present(2, "recommended");
    expect(block(1, attemptId(3))).toBe(true);
    expect(block(1, attemptId(3))).toBe(false);
    expect(block(2, attemptId(3))).toBe(true);
    expect(exit(1)).toBe(true);
    expect(exit(1)).toBe(false);
    expect(block(1, attemptId(4))).toBe(true);
    const summary = metrics.summarize("all");
    expect(summary.total).toMatchObject({
      exits: 1,
      exitRate: 0.5,
      exitDiagnostics: { price: 3 },
    });
    expect(
      summary.profiles.filter((profile) => profile.attempts > 0),
    ).toMatchObject([
      {
        game: "cs2",
        priority: "fluidez",
        exits: 1,
        exitDiagnostics: { price: 2 },
      },
      {
        game: "valorant",
        priority: "qualidade",
        exits: 0,
        exitDiagnostics: { price: 1 },
      },
    ]);
    elapse(dayMs);
    expect(block(1, attemptId(5))).toBe(false);
    expect(exit(2)).toBe(false);
    elapse(29 * dayMs);
    expect(metrics.summarize("all")).toEqual(summary);
  });
});

it("registra uma confirmação de estudo sem atribuir um jogo", () => {
  const { metrics, present } = simulation();
  metrics.record({
    type: "started",
    attemptId: attemptId(0),
    purpose: "study-work",
    workload: "multitarefa",
  });
  present(0, "recommended");
  const summary = guidedMetricsSummarySchema.parse(metrics.summarize("all"));
  expect(summary.total.attempts).toBe(1);
  expect(summary.profiles.filter((profile) => profile.attempts > 0)).toEqual([
    expect.objectContaining({
      purpose: "study-work",
      workload: "multitarefa",
      recommendations: 1,
    }),
  ]);
});

it("mede a cobertura de FPS só na apresentação inicial de jogos e preserva estudo sem campos de jogo", () => {
  const { metrics, start, present, elapse } = simulation();
  start(1);
  expect(
    metrics.record({
      type: "presented",
      attemptId: attemptId(1),
      result: "recommended",
      measured: true,
      band: "up-to-5k",
    }),
  ).toBe(true);
  present(1, "unavailable");
  start(2);
  present(2, "recommended");
  start(3);
  present(3, "over-budget");
  metrics.record({
    type: "started",
    attemptId: attemptId(4),
    purpose: "study-work",
    workload: "cotidiano",
  });
  expect(
    metrics.record({
      type: "presented",
      attemptId: attemptId(4),
      result: "recommended",
      measured: true,
      band: "up-to-5k",
    }),
  ).toBe(false);
  present(4, "recommended");
  elapse(31 * dayMs);
  const summary = guidedMetricsSummarySchema.parse(metrics.summarize("all"));
  expect(summary.total).toMatchObject({
    recommendations: 3,
    fpsCoverage: 0.5,
    fpsByPrice: { "up-to-5k": { shown: 1, measured: 1 } },
  });
  expect(
    summary.profiles.find(
      (p) => "game" in p && p.game === "cs2" && p.priority === "fluidez",
    ),
  ).toMatchObject({ fpsByPrice: { "up-to-5k": { shown: 1, measured: 1 } } });
  expect(summary.profiles.find((p) => "workload" in p)).not.toHaveProperty(
    "fpsCoverage",
  );
});

it("mede personalização por tentativa, sem registrar preços ou atribuir a saída à Bancada", () => {
  const { metrics, start, present, elapse } = simulation();
  start(1);
  const event = {
    type: "customized",
    attemptId: attemptId(1),
    role: "cpu",
    cost: "lower",
  };
  expect(metrics.record(event)).toBe(false);
  present(1, "recommended");
  expect(metrics.record({ ...event, price: 100 })).toBe(false);
  expect(metrics.record({ type: "cancelled", attemptId: attemptId(1) })).toBe(
    true,
  );
  expect(metrics.record(event)).toBe(true);
  expect(metrics.record(event)).toBe(false);
  expect(metrics.record({ ...event, role: "memory", cost: "higher" })).toBe(
    true,
  );
  elapse(dayMs);
  expect(metrics.record({ ...event, role: "storage" })).toBe(false);
  elapse(30 * dayMs);
  expect(metrics.summarize("all").total).toMatchObject({
    attempts: 1,
    recommendations: 1,
    exits: 0,
    workbench: 1,
    customizations: 1,
    cancellations: 1,
    costIncreases: 1,
    costDecreases: 1,
    roles: { cpu: 1, memory: 1 },
  });
});

it.each([
  [300_000, "up-to-3k"],
  [300_001, "up-to-4k"],
  [400_000, "up-to-4k"],
  [400_001, "up-to-5k"],
  [500_000, "up-to-5k"],
  [500_001, "above-5k"],
] as const)("classifica a faixa para %i centavos", (amount, band) =>
  expect(priceBand(amount)).toBe(band),
);
it.each([
  [-1, "lower"],
  [0, "equal"],
  [1, "higher"],
  [undefined, undefined],
] as const)("classifica a diferença de %s centavos", (amount, direction) =>
  expect(costChange(amount)).toBe(direction),
);
it("preserva uma tentativa e uma saída geral para as duas modalidades", () => {
  const { metrics, elapse } = simulation();
  const id = attemptId(1);
  const record = (event: object) => metrics.record({ attemptId: id, ...event });
  expect(
    record({
      type: "started",
      game: "cs2",
      priority: "fluidez",
      preference: "compare",
    }),
  ).toBe(true);
  record({
    type: "presented",
    result: "recommended",
    displayed: "desktop",
    outcomes: { desktop: "recommended", parts: "recommended" },
    comparison: true,
  });
  expect(record({ type: "exited", modality: "desktop" })).toBe(true);
  expect(record({ type: "switched", modality: "parts" })).toBe(true);
  expect(record({ type: "switched", modality: "parts" })).toBe(false);
  expect(record({ type: "exited" })).toBe(true);
  expect(record({ type: "exited" })).toBe(false);
  record({ type: "switched", modality: "desktop" });
  elapse(31 * dayMs);
  const summary = guidedMetricsSummarySchema.parse(metrics.summarize("all"));
  expect(summary.total).toMatchObject({
    attempts: 1,
    exits: 1,
    exitRate: 1,
    comparePreferences: 1,
    comparisons: 1,
    desktop: { recommendations: 1, switches: 1, exits: 1, abandoned: 0 },
    parts: { recommendations: 1, switches: 1, exits: 1, abandoned: 0 },
  });
});
it("atribui a importação ao montado e o abandono à modalidade visitada sem saída após 24 horas", () => {
  const { metrics, elapse } = simulation();
  const id = attemptId(1);
  const record = (event: object) => metrics.record({ attemptId: id, ...event });
  record({
    type: "started",
    game: "cs2",
    priority: "fluidez",
    preference: "desktop",
  });
  record({
    type: "presented",
    result: "recommended",
    displayed: "desktop",
    outcomes: { desktop: "recommended", parts: "recommended" },
  });
  expect(record({ type: "opened", modality: "desktop" })).toBe(true);
  expect(record({ type: "opened", modality: "desktop" })).toBe(false);
  record({ type: "switched", modality: "parts" });
  expect(metrics.summarize("all").total.parts.abandoned).toBe(0);
  elapse(dayMs);
  expect(metrics.summarize("all").total).toMatchObject({
    workbench: 1,
    exits: 0,
    desktop: { preferences: 1, workbench: 1, abandoned: 0 },
    parts: { workbench: 0, abandoned: 1 },
  });
});
it("preserva o primeiro desfecho ao aceitar uma alternativa recomendada", () => {
  const { metrics } = simulation();
  const id = attemptId(1);
  const record = (event: object) => metrics.record({ attemptId: id, ...event });
  record({
    type: "started",
    game: "cs2",
    priority: "fluidez",
    preference: "desktop",
  });
  record({
    type: "presented",
    result: "unavailable",
    displayed: "desktop",
    outcomes: { desktop: "unavailable", parts: "recommended" },
  });
  expect(record({ type: "exited" })).toBe(false);
  expect(record({ type: "switched", modality: "parts" })).toBe(true);
  expect(record({ type: "exited" })).toBe(true);
  expect(metrics.summarize("all").total).toMatchObject({
    unavailable: 1,
    commercialResults: 1,
    exitRate: 1,
    exits: 1,
    desktop: { unavailable: 1 },
    parts: { recommendations: 1, exits: 1 },
  });
});
