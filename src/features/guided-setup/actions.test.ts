import { expect, it, vi } from "vitest";
import { consultGuidedSetup } from "./actions";
import { guidedConsultationResultSchema } from "./schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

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
        pixCents: 58000,
        affiliate: false,
        checkedAt: "2026-12-13T14:00:00Z",
      },
    ],
  });
  expect(result.configuration.totalCents).toBe(442000);
  expect(JSON.stringify(result)).not.toContain("https://");
});
