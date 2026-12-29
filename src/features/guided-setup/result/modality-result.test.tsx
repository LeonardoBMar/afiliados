// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "@/mocks/recommendations";
import { presentedResult } from "../consultation/consultation-response";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { GuidedResult } from "./guided-result";
import type { GuidedChoice, GuidedConsultationResult } from "../schemas";
import type { PurchaseModality } from "@/features/recommendations/modality-schemas";

afterEach(cleanup);

const pc = {
  profile: { game: "cs2", priority: "fluidez", resolution: "1080p" } as const,
  id: "atlas-g",
  name: "Atlas G",
  revision: 1,
  pixCents: 475000,
  requiresInternalInstallation: false,
  readyToUse: true,
  limitations: [],
  offer: {
    id: "oferta-atlas-g",
    affiliate: false,
    checkedAt: "2026-12-13T14:30:00Z",
    directSale: true,
    fulfilledBy: "seller" as const,
    store: "Loja A",
    seller: "Loja A",
  },
  rationale: "Atende ao perfil confirmado.",
};

const choice: GuidedChoice = {
  preference: "compare",
  primaryModality: "desktop",
  alternativeModality: "parts",
  primaryReason: "desktop-practicality",
  status: "both-eligible",
  requiresUserChoiceForAlternative: false,
  desktop: { status: "recommended", desktop: pc },
};

function panel(
  result: GuidedConsultationResult,
  budgetCents = 500000,
  demo = false,
) {
  const onEditBudget = vi.fn();
  function Panel() {
    const [displayed, setDisplayed] = useState<PurchaseModality>();
    return (
      <GuidedResult
        exitContext={
          demo
            ? {
                scope: crypto.randomUUID(),
                scenario: "available",
                submission: {
                  attemptId: crypto.randomUUID(),
                  request: { ...pc.profile, budgetCents },
                },
                apply: vi.fn(),
              }
            : undefined
        }
        result={result}
        budgetCents={budgetCents}
        profile="CS2 · Fluidez · 1080p"
        shouldFocus
        offersDisabled={false}
        displayed={displayed}
        onDisplay={setDisplayed}
        onRecover={vi.fn()}
        onEdit={vi.fn()}
        onReconsult={vi.fn()}
        onEditBudget={onEditBudget}
      />
    );
  }
  render(<Panel />);
  return { user: userEvent.setup(), onEditBudget };
}

async function parts() {
  return toGuidedConsultationResult(
    await createMockQuery("available")({
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 500000,
    }),
  );
}

test("alterna por teclado entre o PC e as peças mantendo foco e ofertas abertas", async () => {
  const { user } = panel({ ...(await parts()), choice });
  const desktop = screen.getByRole("heading", {
    name: "PC montado recomendado",
  });
  expect(document.activeElement).toBe(desktop);
  expect(screen.getByText("Atlas G")).toBeTruthy();
  expect(screen.getByText("Pronto para usar")).toBeTruthy();
  expect(screen.getByText(/4.750,00/)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Ver ofertas das peças" }),
  ).toBeNull();
  screen.getByRole("button", { name: "Ver peças separadas" }).focus();
  await user.keyboard("{Enter}");
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Configuração recomendada" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Ver ofertas das peças" }),
  );
  await user.click(screen.getByRole("button", { name: "Ver PC montado" }));
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "PC montado recomendado" }),
  );
  expect(
    screen.queryByRole("heading", { name: "Ofertas das peças" }),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: "Ver peças separadas" }));
  expect(
    screen.getByRole("heading", { name: "Ofertas das peças" }),
  ).toBeTruthy();
});

test("a apresentação acompanha a modalidade visível mesmo com falha parcial", async () => {
  const result = {
    ...(await parts()),
    choice: {
      ...choice,
      desktop: {
        status: "error" as const,
        reason: "invalid-response" as const,
      },
      preference: "desktop" as const,
      primaryModality: undefined,
      requiresUserChoiceForAlternative: true,
    },
  };
  expect(presentedResult(result).status).toBe("error");
  expect(presentedResult(result, "parts").status).toBe("recommended");
  const { user } = panel(result);
  expect(screen.getByRole("alert").textContent).toContain("Falha");
  await user.click(screen.getByRole("button", { name: "Ver peças separadas" }));
  expect(
    screen.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeTruthy();
});

test("identifica a instalação que fica com o comprador", async () => {
  panel({
    ...(await parts()),
    choice: {
      ...choice,
      desktop: {
        status: "recommended",
        desktop: {
          ...pc,
          readyToUse: false,
          requiresInternalInstallation: true,
          pendingInstallations: ["graphics"],
        },
      },
    },
  });
  expect(screen.getByText(/Instalar: Placa de vídeo/i)).toBeTruthy();
});

test("mostra o custo das duas compras sem alegar ganho de desempenho", async () => {
  const result = await parts();
  if (result.status !== "recommended") throw new Error("Sem torre");
  result.configuration.items.forEach(({ offers }, index) => {
    offers[0].sellerKey = index === 0 ? 1 : 2;
  });
  panel({
    ...result,
    choice: {
      ...choice,
      desktop: {
        status: "recommended",
        desktop: {
          ...pc,
          benchmark: {
            fps: 98,
            metric: "average-fps",
            preset: "Alto",
            reference: { simulated: true },
          },
        },
      },
      comparison: {
        warranty: "12 meses",
        level: "goal",
        components: [{ label: "CPU", value: "Exemplo" }],
        delivery: "Montado",
        system: "Sem sistema",
        peripherals: "Monitor à parte",
      },
    },
  });
  expect(screen.getByText(/2 vendedores/)).toBeTruthy();
  expect(screen.getByText(/Consulte prazo/)).toBeTruthy();
  expect(screen.getByText(/PC montado · 98 FPS/)).toBeTruthy();
  expect(screen.getByText("Mesmo objetivo")).toBeTruthy();
  expect(screen.getByText(/Diferença no PIX/).textContent).toContain("130,00");
  expect(screen.getByText(/Sem protocolos comparáveis/)).toBeTruthy();
});

test.each(["cotidiano", "multitarefa"] as const)(
  "compara atividades de %s sem FPS",
  async (workload) => {
    const profile = { purpose: "study-work", workload } as const;
    const result = toGuidedConsultationResult(
      await createMockQuery("available")({ ...profile, budgetCents: 500000 }),
    );
    expect(result.status).toBe("recommended");
    panel({
      ...result,
      choice: {
        ...choice,
        desktop: {
          status: "recommended",
          desktop: {
            ...pc,
            profile,
            rationale: "Atende às atividades solicitadas.",
          },
        },
        comparison: {
          level: "goal",
          components: [{ label: "Processador", value: "Exemplo" }],
          delivery: "Montado",
          system: "Sem sistema",
          peripherals: "Monitor à parte",
        },
      },
    });
    expect(
      screen.getByText(/PC · Atende às atividades solicitadas.*Peças ·/),
    ).toBeTruthy();
    expect(screen.queryByText(/FPS/i)).toBeNull();
  },
);

test("associa vendedor, entrega, horário e afiliação à compra do PC", async () => {
  const desktop = {
    ...pc,
    revisionToken: crypto.randomUUID(),
    offer: {
      ...pc.offer,
      affiliate: true,
      directSale: false,
      seller: "Parceira",
      fulfilledBy: "platform" as const,
    },
  };
  panel(
    {
      ...(await parts()),
      choice: { ...choice, desktop: { status: "recommended", desktop } },
    },
    500_000,
    true,
  );
  screen.getByRole("button", {
    name: /Comprar PC montado/,
    description:
      /Vendido por Parceira.*Entregue por Loja A.*Conferida.*11:30.*Brasília.*Link de afiliado.*Podemos receber comissão/,
  });
});

test("PC montado exige nova escolha se a revisão mudou e não abre aba", async () => {
  const original = await parts();
  const fetchDemo = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ status: "changed", reason: "variant" }),
    );
  vi.stubGlobal("fetch", fetchDemo);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  try {
    const { user } = panel(
      {
        ...original,
        choice: {
          ...choice,
          desktop: {
            status: "recommended",
            desktop: { ...pc, revisionToken: crypto.randomUUID() },
          },
        },
      },
      500_000,
      true,
    );
    await user.click(
      screen.getByRole("button", { name: /Comprar PC montado/ }),
    );
    expect(await screen.findByText(/recomendação suspensa/i)).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "PC montado recomendado" }),
    ).toBeNull();
    await user.click(
      screen.getByRole("button", { name: "Ver peças separadas" }),
    );
    await user.click(screen.getByRole("button", { name: "Ver PC montado" }));
    expect(screen.getByText(/recomendação suspensa/i)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Comprar PC montado/ }),
    ).toBeNull();
    expect(open).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});

test("ignora a aprovação de outra revisão do mesmo conjunto", async () => {
  const original = await parts();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(
      Response.json({
        status: "approved",
        destination: "/modo-guiado/saida",
        affiliate: false,
        modelId: pc.id,
        offerId: pc.offer.id,
        revisionToken: crypto.randomUUID(),
      }),
    ),
  );
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  try {
    const { user } = panel(
      {
        ...original,
        choice: {
          ...choice,
          desktop: {
            status: "recommended",
            desktop: { ...pc, revisionToken: crypto.randomUUID() },
          },
        },
      },
      500_000,
      true,
    );
    await user.click(
      screen.getByRole("button", { name: /Comprar PC montado/ }),
    );
    expect(
      await screen.findByText(/Não foi possível conferir a oferta/),
    ).toBeTruthy();
    expect(open).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
