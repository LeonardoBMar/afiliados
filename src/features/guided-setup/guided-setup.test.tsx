// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../mocks/recommendations";
import type { Scenario } from "../recommendations/preview-scenarios";
import type {
  GuidedConsultationAction,
  GuidedConsultationResult,
} from "./schemas";
import { toGuidedConsultationResult } from "./consultation/consultation-result";
import type { GuidedRequest } from "../catalog/schemas";
import { GuidedForm as SetupForm } from "./form/guided-form";
import {
  StrictMode,
  useLayoutEffect,
  useRef,
  type ComponentProps,
} from "react";

async function consultFixture(request: GuidedRequest, scenario?: Scenario) {
  return toGuidedConsultationResult(await createMockQuery(scenario)(request));
}

function GuidedForm({
  onConfirm,
  consultAction = async ({ request }) => {
    onConfirm?.(request);
    return consultFixture(request);
  },
  ...props
}: Omit<ComponentProps<typeof SetupForm>, "consultAction" | "demo"> & {
  consultAction?: GuidedConsultationAction;
  onConfirm?: (request: GuidedRequest) => void;
}) {
  return <SetupForm {...props} consultAction={consultAction} />;
}

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
});

test("associa e foca o erro de jogo após escolher a finalidade", async () => {
  const user = userEvent.setup();
  render(<GuidedForm initialAnswers={{ purpose: "gaming" }} />);

  const game = screen.getByRole("radio", { name: "CS2 — Counter-Strike 2" });
  const submit = screen.getByRole("button", { name: "Encontrar meu PC" });
  expect(game.getAttribute("aria-describedby")).toBeNull();

  await user.click(submit);

  const error = screen.getByText("Escolha o jogo principal.");
  expect(document.activeElement).toBe(game);

  expect(game.getAttribute("aria-describedby")).toBe(error.id);
  expect(screen.queryByText("Escolha sua prioridade em 1080p.")).toBeNull();

  await user.keyboard("[Space]");
  expect(screen.queryByText("Escolha o jogo principal.")).toBeNull();
});

test.each([
  ["", "Informe quanto você pode gastar nas peças da torre."],
  ["0", "Informe um valor maior que zero."],
  ["-4500", "Informe um valor maior que zero."],
  ["4500.50", "Use um valor em reais, como 4.500,50."],
  ["4.500,999", "Use no máximo duas casas decimais."],
  ["90.071.992.547.409,92", "O valor informado é alto demais."],
])(
  "explica o teto inválido %j ao sair do campo e foca no envio",
  async (value, message) => {
    const user = userEvent.setup();
    render(<GuidedForm initialAnswers={{ purpose: "gaming" }} />);

    const game = screen.getByRole<HTMLInputElement>("radio", {
      name: "CS2 — Counter-Strike 2",
    });
    await user.click(game);

    const ceiling = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Teto do orçamento em reais",
    });
    await user.click(ceiling);
    if (value) await user.paste(value);
    expect(screen.queryByText(message, { exact: true })).toBeNull();

    await user.tab();

    expect(ceiling.getAttribute("aria-invalid")).toBe("true");
    expect(ceiling.getAttribute("aria-describedby")).toBe(
      screen.getByText(message).id,
    );

    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    expect(document.activeElement).toBe(ceiling);
    expect(ceiling.value).toBe(value);
    expect(game.checked).toBe(true);
  },
);

test("mantém a digitação parcial até a correção do teto", async () => {
  const user = userEvent.setup();
  render(<GuidedForm initialAnswers={{ purpose: "gaming" }} />);
  const ceiling = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Teto do orçamento em reais",
  });

  await user.type(ceiling, "4500,");
  expect(ceiling.getAttribute("aria-invalid")).toBeNull();
  await user.tab();
  expect(ceiling.value).toBe("4500,");
  expect(ceiling.getAttribute("aria-invalid")).toBe("true");

  await user.type(ceiling, "50");
  expect(ceiling.value).toBe("4500,50");
  expect(ceiling.getAttribute("aria-invalid")).toBeNull();
});

test.each([
  ["CS2 — Counter-Strike 2", "cs2", "Mais FPS", "fluidez"],
  ["CS2 — Counter-Strike 2", "cs2", "Melhor imagem", "qualidade"],
  ["Valorant", "valorant", "Mais FPS", "fluidez"],
  ["Valorant", "valorant", "Melhor imagem", "qualidade"],
] as const)(
  "confirma %s em %s com %s (%s) e o teto exato ao teclar Enter",
  async (gameName, game, priorityName, priority) => {
    const user = userEvent.setup();
    const onConfirm = vi.fn<(request: GuidedRequest) => void>();
    render(
      <GuidedForm
        initialAnswers={{ purpose: "gaming" }}
        onConfirm={onConfirm}
      />,
    );

    const chosenGame = screen.getByRole<HTMLInputElement>("radio", {
      name: gameName,
    });
    const priorities = screen.getByRole("group", {
      name: "3. O que você prefere em 1080p?",
    });
    const chosenPriority = within(priorities).getByRole<HTMLInputElement>(
      "radio",
      { name: priorityName },
    );
    const ceiling = screen.getByRole<HTMLInputElement>("textbox");

    const help = screen.getByText("Está em dúvida?");
    await user.click(help);
    expect(
      within(priorities)
        .getAllByRole<HTMLInputElement>("radio")
        .every((option) => !option.checked),
    ).toBe(true);

    await user.click(chosenPriority);
    for (const name of ["R$ 3 mil", "R$ 4 mil", "R$ 5 mil"]) {
      const shortcut = screen.getByRole("button", { name });
      shortcut.focus();
      await user.keyboard("{Enter}");
    }
    await user.clear(ceiling);
    await user.paste("R$ 4.500,50");

    const otherGame = screen.getByRole<HTMLInputElement>("radio", {
      name: game === "cs2" ? "Valorant" : "CS2 — Counter-Strike 2",
    });
    await user.click(otherGame);
    await user.click(chosenGame);
    expect(chosenGame.checked).toBe(true);
    expect(otherGame.checked).toBe(false);
    expect(chosenPriority.checked).toBe(true);
    expect(ceiling.value).toBe("4.500,50");
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(ceiling);
    await user.keyboard("{Enter}");

    expect(onConfirm.mock.calls).toEqual([
      [{ game, priority, resolution: "1080p", budgetCents: 450050 }],
    ]);
  },
);

test("foca a prioridade ausente sem confirmar e bloqueia duplo clique após corrigir", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn<(request: GuidedRequest) => void>();
  render(
    <GuidedForm initialAnswers={{ purpose: "gaming" }} onConfirm={onConfirm} />,
  );

  await user.click(screen.getByRole("radio", { name: "Valorant" }));
  await user.click(screen.getByRole("button", { name: "R$ 4 mil" }));

  const submit = screen.getByRole("button", { name: "Encontrar meu PC" });
  await user.click(submit);
  const priority = screen.getByRole("radio", { name: "Mais FPS" });
  const error = screen.getByText("Escolha sua prioridade em 1080p.");
  expect(document.activeElement).toBe(priority);

  expect(priority.getAttribute("aria-describedby")?.split(" ")).toContain(
    error.id,
  );
  expect(onConfirm).not.toHaveBeenCalled();

  await user.keyboard("[Space]");
  expect(screen.queryByText("Escolha sua prioridade em 1080p.")).toBeNull();
  await user.dblClick(submit);
  expect(onConfirm.mock.calls).toEqual([
    [
      {
        game: "valorant",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 400000,
      },
    ],
  ]);
  expect(screen.getByText("Respostas confirmadas.")).toBeTruthy();

  await user.click(screen.getByRole("radio", { name: "Melhor imagem" }));
  const update = screen.getByRole("button", { name: "Atualizar recomendação" });
  expect(onConfirm).toHaveBeenCalledTimes(1);

  await user.dblClick(update);
  expect(onConfirm.mock.calls).toEqual([
    [
      {
        game: "valorant",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 400000,
      },
    ],
    [
      {
        game: "valorant",
        priority: "qualidade",
        resolution: "1080p",
        budgetCents: 400000,
      },
    ],
  ]);
});

test("orienta ao sair de cada grupo vazio sem marcar uma escolha", async () => {
  const user = userEvent.setup();
  render(<GuidedForm initialAnswers={{ purpose: "gaming" }} />);
  for (const [name, message] of [
    ["CS2 — Counter-Strike 2", "Escolha o jogo principal."],
    ["Mais FPS", "Escolha sua prioridade em 1080p."],
  ] as const) {
    const option = screen.getByRole<HTMLInputElement>("radio", { name });
    expect(screen.queryByText(message)).toBeNull();
    option.focus();
    await user.tab();
    const error = screen.getByText(message);
    expect(option.getAttribute("aria-describedby")?.split(" ")).toContain(
      error.id,
    );
    expect(option.checked).toBe(false);
    await user.click(option);
    expect(screen.queryByText(message)).toBeNull();
  }
});

test("permite redigitar os centavos depois de corrigir um envio inválido", async () => {
  const user = userEvent.setup();
  render(<GuidedForm initialAnswers={{ game: "cs2", priority: "fluidez" }} />);
  const field = screen.getByRole<HTMLInputElement>("textbox");
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  expect(field.getAttribute("aria-invalid")).toBe("true");
  await user.type(field, "4400");
  await user.tab();
  await user.clear(field);
  await user.type(field, "4500,");
  expect(field.getAttribute("aria-invalid")).toBeNull();
  await user.keyboard("{Enter}");
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(field.value).toBe("4500,");
});

test("consulta só após confirmação, anuncia a espera e foca a torre retornada", async () => {
  const user = userEvent.setup();
  const { promise: wait, resolve: complete } = Promise.withResolvers<void>();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) => {
    await wait;
    return consultFixture(request);
  });
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 500000 }}
      consultAction={consultAction}
    />,
  );

  expect(consultAction).not.toHaveBeenCalled();
  await user.dblClick(screen.getByRole("button", { name: "Encontrar meu PC" }));
  expect(
    screen.getByRole("button", { name: "Procurando configuração…" }),
  ).toBeTruthy();
  expect(
    screen.getByText("Procurando uma configuração para suas escolhas."),
  ).toBeTruthy();
  expect(consultAction).toHaveBeenCalledTimes(1);
  complete();

  const title = await screen.findByRole("heading", {
    name: "Configuração recomendada",
  });
  expect(document.activeElement).toBe(title);
  expect(screen.getByText("Torre B (simulação)")).toBeTruthy();
  expect(screen.getByText("CS2 · Mais FPS · 1080p")).toBeTruthy();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Configuração atualizada" }),
  );
  expect(screen.getByText("Revisão 1")).toBeTruthy();
});

test("preserva o foco de quem edita após confirmar a consulta", async () => {
  const user = userEvent.setup();
  const { promise: wait, resolve: complete } = Promise.withResolvers<void>();
  const consultAction: GuidedConsultationAction = async ({ request }) => {
    await wait;
    return consultFixture(request);
  };
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 500000 }}
      consultAction={consultAction}
    />,
  );

  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const newGame = screen.getByRole("radio", { name: "Valorant" });
  await user.click(newGame);
  complete();

  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(document.activeElement).toBe(newGame);
  expect(screen.getByText("CS2 · Mais FPS · 1080p")).toBeTruthy();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Configuração atualizada" }),
  );
  expect(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  ).toBeTruthy();
});

test.each(["resultado", "erro"])(
  "ignora o %s tardio de uma consulta substituída",
  async (late) => {
    const user = userEvent.setup();
    const {
      promise: first,
      resolve: completeFirst,
      reject: failFirst,
    } = Promise.withResolvers<void>();
    const consultAction: GuidedConsultationAction = async ({ request }) => {
      if ("game" in request && request.game === "cs2") await first;
      return consultFixture(request);
    };
    render(
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
        consultAction={consultAction}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    await user.click(screen.getByRole("radio", { name: "Valorant" }));
    await user.click(
      screen.getByRole("button", { name: "Atualizar recomendação" }),
    );
    await screen.findByText("Valorant · Mais FPS · 1080p");
    await act(async () => {
      if (late === "erro") failFirst(new Error("Falha tardia"));
      else completeFirst();
    });
    expect(screen.queryByText("CS2 · Mais FPS · 1080p")).toBeNull();
    await user.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(
      screen.getByRole("radio", { name: "Jogar" }),
    );
    await user.keyboard("{ArrowRight}");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getAllByRole("heading", { name: "Configuração recomendada" }),
    ).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Configuração atualizada" })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  },
);

test("informa a indisponibilidade sem mostrar uma torre parcial quando falta oferta", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 500000 }}
      consultAction={async ({ request }) =>
        consultFixture(request, "out-of-stock")
      }
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const heading = await screen.findByRole("heading", {
    name: "Configuração indisponível",
  });
  expect(document.activeElement).toBe(heading);
  expect(screen.queryByText(/Torre .+ \(simulação\)/)).toBeNull();
  expect(screen.queryByText("Configuração revisada")).toBeNull();
});

test.each([
  [442000, "Total igual ao seu teto"],
  [442001, "R$ 0,01 abaixo do seu teto"],
])(
  "apresenta as peças e o total no PIX para o teto de %i centavos",
  async (budgetCents, budgetSummary) => {
    const user = userEvent.setup();
    render(
      <GuidedForm
        initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents }}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));

    const result = await screen.findByRole("region", {
      name: "Configuração recomendada",
    });
    const parts = within(result).getByRole("list", { name: "Peças da torre" });
    const rows = within(parts).getAllByRole("listitem");
    expect(rows).toHaveLength(6);
    expect(
      within(rows[0]!).getByText("Processador A · 4 núcleos"),
    ).toBeTruthy();
    expect(within(rows[0]!).getByText("Vídeo integrado")).toBeTruthy();
    expect(within(rows[0]!).getByText("Cooler incluído")).toBeTruthy();
    expect(within(rows[2]!).getByText("2 unidades")).toBeTruthy();
    expect(within(rows[2]!).getByText("R$ 560,00")).toBeTruthy();
    expect(within(result).getByText("Total das peças no PIX")).toBeTruthy();
    expect(within(result).getByRole("definition").textContent).toMatch(
      /R\$\s*4\.420,00/,
    );
    expect(within(result).getByText(budgetSummary)).toBeTruthy();
    expect(
      within(result).getByText(
        /não inclui frete, montagem, sistema operacional ou periféricos/,
      ),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "R$ 5 mil" }));
    expect(within(result).getByText(budgetSummary)).toBeTruthy();
  },
);

test("distingue as unidades avulsas do kit e lê o preço completo da composição detalhada", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{
        game: "cs2",
        priority: "fluidez",
        budgetCents: 1234568374815,
      }}
      consultAction={async ({ request }) =>
        consultFixture(request, "composicao-detalhada")
      }
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));

  const result = await screen.findByRole("region", {
    name: "Configuração recomendada",
  });
  const parts = within(result).getByRole("list", { name: "Peças da torre" });
  const rows = within(parts).getAllByRole("listitem");
  expect(rows).toHaveLength(9);
  expect(
    within(rows[0]!).getByText(
      "Processador Série Edição Especial de Alto Desempenho · Revisão de Catálogo 2026 para Bancadas Compactas",
    ),
  ).toBeTruthy();
  expect(within(rows[0]!).getByText("R$ 12.345.678.900,12")).toBeTruthy();
  expect(within(rows[3]!).getByText("2 unidades")).toBeTruthy();
  expect(within(rows[4]!).getByText("Kit DDR4 · 16 GB")).toBeTruthy();
  expect(within(rows[4]!).getByText("1 kit de 2 módulos")).toBeTruthy();
  expect(within(rows[4]!).getByText("R$ 123,45")).toBeTruthy();
  expect(within(result).getByText("R$ 12.345.683.748,14")).toBeTruthy();
});

test("trata uma recomendação que excede o teto confirmado como erro de consulta", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 441999 }}
      consultAction={async ({ request }) =>
        consultFixture({ ...request, budgetCents: 442000 })
      }
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));

  expect(
    await screen.findByRole("heading", {
      name: "Não conseguimos consultar as configurações",
    }),
  ).toBeTruthy();
  expect(screen.queryByText("Total das peças no PIX")).toBeNull();
});

test.each([
  [500000, "140 FPS médios"],
  [
    442000,
    "Ainda não temos uma medição comparável de FPS para esta configuração.",
  ],
])(
  "explica os critérios e a medição com teto de %i centavos",
  async (budgetCents, performance) => {
    const user = userEvent.setup();
    render(
      <GuidedForm
        initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents }}
        consultAction={async ({ request }) =>
          consultFixture(request, "evidencias")
        }
      />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    const result = within(
      await screen.findByRole("region", {
        name: "Configuração recomendada",
      }),
    );

    expect(
      result.getByRole("heading", { name: "Por que esta torre?" }),
    ).toBeTruthy();
    expect(
      result.getByText(
        /No CS2 em 1080p, a prioridade é manter movimentos suaves/,
      ),
    ).toBeTruthy();
    expect(result.getByText(performance)).toBeTruthy();
    expect(result.queryByText(/maior FPS|melhor desempenho/i)).toBeNull();

    const criteria = result.getByText("Ver critérios e fontes");
    await user.click(criteria);
    expect(result.getByText("Fonte da avaliação simulada")).toBeTruthy();
    if (budgetCents === 500000) {
      expect(result.getByText("Fonte da medição simulada")).toBeTruthy();
      expect(
        result.getByText("Reconstrução de imagem desativada"),
      ).toBeTruthy();
      expect(result.getByText("Geração de quadros inaplicável")).toBeTruthy();
    } else expect(result.queryByText("Fonte da medição simulada")).toBeNull();
    expect(result.queryAllByRole("link")).toHaveLength(0);

    const [processor] = result.getAllByRole("listitem");
    expect(processor).toBeTruthy();
    const part = within(processor!);
    expect(part.getByText(/threads/)).toBeTruthy();
    const explanation = part.getByText("Para que serve?");
    await user.click(explanation);
    expect(part.getByText(/Executa as instruções do jogo/)).toBeTruthy();
    expect(part.getByText(/Retira calor das peças/)).toBeTruthy();
    if (budgetCents === 442000)
      expect(part.getByText(/Gera os quadros/)).toBeTruthy();
    else expect(part.queryByText(/Gera os quadros/)).toBeNull();
  },
);
test("só preenche o menor total completo a pedido e exige nova confirmação", async () => {
  const user = userEvent.setup();
  const consultAction = vi.fn<GuidedConsultationAction>(({ request }) =>
    consultFixture(request),
  );
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 441999 }}
      consultAction={consultAction}
    />,
  );

  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const heading = await screen.findByRole("heading", {
    name: "Orçamento insuficiente",
  });
  const budget = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Teto do orçamento em reais",
  });
  expect(document.activeElement).toBe(heading);
  expect(screen.getByText("Falta R$ 0,01")).toBeTruthy();
  expect(budget.value).toBe("4.419,99");

  await user.click(screen.getByRole("button", { name: "Alterar orçamento" }));
  expect(document.activeElement).toBe(budget);
  expect(budget.value).toBe("4.419,99");

  await user.click(
    screen.getByRole("button", { name: /Usar R\$\s*4\.420,00 como teto/ }),
  );
  expect(document.activeElement).toBe(budget);
  expect(budget.value).toBe("4.420,00");
  expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toMatch(
    /4\.420,00/,
  );
  expect(consultAction).toHaveBeenCalledTimes(1);

  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  expect(
    await screen.findByRole("heading", { name: "Configuração recomendada" }),
  ).toBeTruthy();
  expect(consultAction.mock.calls[1]?.[0].attemptId).not.toBe(
    consultAction.mock.calls[0]?.[0].attemptId,
  );
});
test.each([
  ["empty", "Estamos preparando as configurações."],
  ["withdrawn", "Ainda não há configuração publicada para este perfil."],
  [
    "expired",
    "Cada torre revisada para este perfil tem pelo menos uma peça sem oferta válida.",
  ],
] as const)(
  "explica a indisponibilidade no cenário %s e permite uma nova tentativa",
  async (scenario, message) => {
    const user = userEvent.setup();
    const consultAction = vi.fn<GuidedConsultationAction>(({ request }) =>
      consultFixture(request, scenario),
    );
    render(
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
        consultAction={consultAction}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    const panel = within(
      await screen.findByRole("region", { name: "Configuração indisponível" }),
    );
    expect(panel.getByText(message)).toBeTruthy();
    expect(panel.queryByText(/R\$|Aumentar|Alterar orçamento/)).toBeNull();
    await user.click(
      panel.getByRole("button", { name: "Consultar novamente" }),
    );
    expect(consultAction.mock.calls[1]?.[0].request).toEqual(
      consultAction.mock.calls[0]?.[0].request,
    );
    expect(consultAction.mock.calls[1]?.[0].attemptId).not.toBe(
      consultAction.mock.calls[0]?.[0].attemptId,
    );
  },
);

test("a falta de estoque na Torre A deixa R$ 120,00 acima do teto para a menor torre completa", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 450000 }}
      consultAction={({ request }) =>
        consultFixture(request, "torre-a-sem-estoque")
      }
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const panel = within(
    await screen.findByRole("region", { name: "Orçamento insuficiente" }),
  );
  expect(panel.getByText("Falta R$ 120,00")).toBeTruthy();
  expect(
    panel.getByRole("button", { name: /Usar R\$\s*4\.620,00 como teto/ }),
  ).toBeTruthy();
  expect(panel.queryByText(/4\.420,00/)).toBeNull();
});
test("mostra os marcos da espera, libera a edição e descarta uma resposta após o limite", async () => {
  vi.useFakeTimers();
  try {
    const late = Promise.withResolvers<GuidedConsultationResult>();
    const consultAction = vi
      .fn<GuidedConsultationAction>(({ request }) => consultFixture(request))
      .mockReturnValueOnce(late.promise);
    render(
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
        consultAction={consultAction}
      />,
    );
    const submit = screen.getByRole("button", { name: "Encontrar meu PC" });
    act(() => submit.click());
    expect(
      screen.getByRole("button", { name: "Procurando configuração…" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("status", { name: "Carregando configuração" }),
    ).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(299));
    expect(
      screen.queryByRole("status", { name: "Carregando configuração" }),
    ).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(
      screen.queryByRole("status", { name: "Carregando configuração" }),
    ).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(2699));
    expect(
      screen.queryByText("Ainda estamos consultando as configurações…"),
    ).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(
      screen.getByText("Ainda estamos consultando as configurações…"),
    ).toBeTruthy();
    await act(() => vi.advanceTimersByTimeAsync(6999));
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
    const budget = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Teto do orçamento em reais",
    });
    act(() => budget.focus());
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(document.activeElement).toBe(budget);
    const panel = within(
      screen.getByRole("region", {
        name: "Não conseguimos consultar as configurações",
      }),
    );
    expect(
      panel.getByText("A consulta demorou mais do que o esperado."),
    ).toBeTruthy();
    expect(consultAction.mock.calls[0]?.[1]?.aborted).toBe(true);

    await act(async () =>
      late.resolve(
        await consultFixture({
          game: "cs2",
          priority: "fluidez",
          resolution: "1080p",
          budgetCents: 500000,
        }),
      ),
    );
    expect(
      screen.queryByRole("heading", { name: "Configuração recomendada" }),
    ).toBeNull();
    const retry = panel.getByRole("button", { name: "Tentar novamente" });
    await act(async () => {
      retry.click();
      retry.click();
    });
    expect(
      screen.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeTruthy();
    expect(consultAction).toHaveBeenCalledTimes(2);
    expect(consultAction.mock.calls[1]?.[0]).toEqual(
      consultAction.mock.calls[0]?.[0],
    );
  } finally {
    vi.useRealTimers();
  }
});
test("repete uma vez após falha transitória e recupera a mesma identificação até completar 24 horas", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-13T14:00:00Z"));
    const consultAction = vi.fn<GuidedConsultationAction>().mockResolvedValue({
      status: "error",
      reason: "service-unavailable",
    });
    render(
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
        consultAction={consultAction}
      />,
    );
    await act(async () =>
      screen.getByRole("button", { name: "Encontrar meu PC" }).click(),
    );
    const retry = () =>
      screen.getByRole("button", { name: "Tentar novamente" });
    expect(consultAction).toHaveBeenCalledTimes(2);
    const first = consultAction.mock.calls[0]?.[0];
    expect(consultAction.mock.calls[1]?.[0]).toEqual(first);

    const recoveryWindow = 24 * 60 * 60 * 1000;
    await act(() => vi.advanceTimersByTimeAsync(recoveryWindow - 1));
    await act(async () => retry().click());
    expect(consultAction).toHaveBeenCalledTimes(4);
    expect(consultAction.mock.calls[2]?.[0]).toEqual(first);
    expect(consultAction.mock.calls[3]?.[0]).toEqual(first);

    await act(() => vi.advanceTimersByTimeAsync(1));
    consultAction.mockImplementation(({ request }) => consultFixture(request));
    await act(async () => retry().click());
    expect(consultAction).toHaveBeenCalledTimes(4);
    expect(screen.getByText(/Sua consulta anterior expirou/)).toBeTruthy();
    await act(async () =>
      screen.getByRole("button", { name: "Encontrar meu PC" }).click(),
    );
    expect(
      screen.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeTruthy();
    expect(consultAction).toHaveBeenCalledTimes(5);
    expect(consultAction.mock.calls[4]?.[0].request).toEqual(first?.request);
    expect(consultAction.mock.calls[4]?.[0].attemptId).not.toBe(
      first?.attemptId,
    );
  } finally {
    vi.useRealTimers();
  }
});

test.each([
  [{ status: "recommended" }, "Não conseguimos confirmar esta configuração."],
  [{ status: "error", reason: "rejected" }, "A consulta não pôde ser aceita."],
])(
  "oferece atualização manual sem repetir a leitura após %o",
  async (response, message) => {
    const user = userEvent.setup();
    const consultAction = vi
      .fn<GuidedConsultationAction>(({ request }) => consultFixture(request))
      .mockResolvedValueOnce(response);
    render(
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
        consultAction={consultAction}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(consultAction).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole("button", { name: "Atualizar consulta" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Configuração recomendada" }),
    ).toBeTruthy();
    expect(consultAction).toHaveBeenCalledTimes(2);
    expect(consultAction.mock.calls[1]?.[0]).toEqual(
      consultAction.mock.calls[0]?.[0],
    );
  },
);

test("conclui o envio imediato durante a montagem em modo estrito", async () => {
  function ImmediateConfirmation() {
    const sent = useRef(false);
    useLayoutEffect(() => {
      if (sent.current) return;
      sent.current = true;
      screen.getByRole("button", { name: "Encontrar meu PC" }).click();
    }, []);
    return (
      <GuidedForm
        initialAnswers={{
          game: "cs2",
          priority: "fluidez",
          budgetCents: 500000,
        }}
      />
    );
  }
  render(
    <StrictMode>
      <ImmediateConfirmation />
    </StrictMode>,
  );
  expect(
    await screen.findByRole("heading", { name: "Configuração recomendada" }),
  ).toBeTruthy();
});

test("leva à comparação na mesma página, com detalhes por peça e divulgação de afiliado", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 450000 }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const open = await screen.findByRole("button", {
    name: "Ver ofertas das peças",
  });
  open.focus();
  await user.keyboard("{Enter}");
  const offers = within(
    screen.getByRole("region", { name: "Ofertas das peças" }),
  );
  expect(document.activeElement).toBe(
    offers.getByRole("heading", { name: "Ofertas das peças" }),
  );
  expect(offers.getByText(/Podemos receber comissão/)).toBeTruthy();

  const processor = within(
    offers.getByRole("article", { name: /Processador A/ }),
  );
  expect(processor.getByText("Loja A (simulação)")).toBeTruthy();
  expect(processor.getByText(/11:00/)).toBeTruthy();
  expect(processor.getByText(/Brasília/)).toBeTruthy();
  await user.click(processor.getByText("Ver mais 1 oferta"));
  expect(processor.getAllByText(/11:00/)).toHaveLength(2);
  expect(processor.getByText("Link de afiliado")).toBeTruthy();
  expect(
    within(offers.getByRole("article", { name: "Gabinete F" })).queryByText(
      /Ver mais/,
    ),
  ).toBeNull();
  expect(offers.queryAllByRole("link")).toHaveLength(0);
});

async function openComparison() {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 450000 }}
      consultAction={({ request }) =>
        consultFixture(request, "comparacao-ofertas")
      }
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await user.click(
    await screen.findByRole("button", { name: "Ver ofertas das peças" }),
  );
  const offers = within(
    screen.getByRole("region", { name: "Ofertas das peças" }),
  );
  const memory = within(offers.getByRole("article", { name: /Módulo DDR4/ }));
  return { user, offers, memory };
}

test("preserva as escolhas das outras peças, pede confirmação e permite voltar ao menor total", async () => {
  const { user, offers, memory } = await openComparison();
  const processor = within(
    offers.getByRole("article", { name: /Processador A/ }),
  );
  const totals = () => offers.getByRole("status").textContent;

  await user.click(memory.getByText("Ver mais 3 ofertas"));
  await user.click(
    memory.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja C (simulação)",
    }),
  );
  expect(
    memory.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja C (simulação)",
    }).checked,
  ).toBe(true);
  expect(totals()).toMatch(/Total com suas escolhas no PIX\s*R\$\s*4\.420,00/);

  await user.click(processor.getByText("Ver mais 1 oferta"));
  await user.click(
    processor.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja B (simulação)",
    }),
  );
  expect(totals()).toMatch(/Menor total disponível no PIX\s*R\$\s*4\.420,00/);
  expect(totals()).toMatch(/Total com suas escolhas no PIX\s*R\$\s*4\.530,00/);
  expect(totals()).toMatch(/R\$\s*30,00 acima do seu teto/);
  await user.click(offers.getByRole("button", { name: "Confirmar escolha" }));
  expect(offers.getByText("Escolha confirmada.")).toBeTruthy();
  expect(
    memory.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja C (simulação)",
    }).checked,
  ).toBe(true);
  expect(
    screen.getByRole<HTMLInputElement>("textbox", {
      name: "Teto do orçamento em reais",
    }).value,
  ).toBe("4.500,00");

  const equallyPricedMemory = memory.getByRole<HTMLInputElement>("radio", {
    name: "Escolher Loja A (simulação)",
  });
  await user.click(equallyPricedMemory);
  expect(document.activeElement).toBe(equallyPricedMemory);
  expect(offers.getByText("Escolha confirmada.")).toBeTruthy();

  await user.click(
    offers.getByRole("button", { name: "Voltar ao menor total" }),
  );
  expect(totals()).toMatch(/Total com suas escolhas no PIX\s*R\$\s*4\.420,00/);
  expect(equallyPricedMemory.checked).toBe(true);
  expect(
    offers.queryByRole("button", { name: "Confirmar escolha" }),
  ).toBeNull();
});

test("pede confirmação de um acréscimo dentro do teto e suspende escolhas durante a edição", async () => {
  const { user, offers, memory } = await openComparison();
  await user.click(memory.getByText("Ver mais 3 ofertas"));
  await user.click(
    memory.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja D (simulação)",
    }),
  );
  expect(offers.getByRole("status").textContent).toMatch(
    /4\.440,00.*60,00 abaixo do seu teto/,
  );

  const confirm = offers.getByRole<HTMLButtonElement>("button", {
    name: "Confirmar escolha",
  });
  expect(confirm.disabled).toBe(false);
  await user.click(screen.getByRole("radio", { name: "Melhor imagem" }));
  expect(confirm.disabled).toBe(true);
  expect(
    memory.getByRole<HTMLInputElement>("radio", {
      name: "Escolher Loja A (simulação)",
    }).disabled,
  ).toBe(true);
  expect(
    offers.getByText(/ofertas correspondem às respostas confirmadas/i),
  ).toBeTruthy();

  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Ver ofertas das peças" }),
  );
  const updatedOffers = within(
    screen.getByRole("region", { name: "Ofertas das peças" }),
  );
  expect(updatedOffers.getByRole("status").textContent).toMatch(
    /Total com suas escolhas no PIX\s*R\$\s*4\.420,00/,
  );
});

test.each([9_999, 10_000])(
  "falha transitória em %i ms respeita o prazo original de 10 segundos",
  async (elapsed) => {
    vi.useFakeTimers();
    const clock = vi.spyOn(performance, "now").mockReturnValue(0);
    try {
      const first = Promise.withResolvers<unknown>();
      const retry = Promise.withResolvers<unknown>();
      const consultAction = vi
        .fn<GuidedConsultationAction>()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(retry.promise);
      const answers = {
        game: "cs2",
        priority: "fluidez",
        budgetCents: 500000,
      } as const;
      render(
        <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
      );
      await act(async () =>
        screen.getByRole("button", { name: "Encontrar meu PC" }).click(),
      );
      await act(() => vi.advanceTimersByTimeAsync(9_999));
      // A resposta pode chegar no limite antes de o navegador executar o temporizador.
      clock.mockReturnValue(elapsed);
      await act(async () =>
        first.resolve({ status: "error", reason: "service-unavailable" }),
      );
      const reads = elapsed < 10_000 ? 2 : 1;
      expect(consultAction).toHaveBeenCalledTimes(reads);
      if (reads === 2) {
        expect(consultAction.mock.calls[1]?.[0]).toEqual(
          consultAction.mock.calls[0]?.[0],
        );
        expect(
          screen.queryByRole("button", { name: "Tentar novamente" }),
        ).toBeNull();
      }
      clock.mockReturnValue(10_000);
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(screen.getByText(/A consulta demorou mais/)).toBeTruthy();
      await act(async () =>
        retry.resolve(
          await consultFixture({ ...answers, resolution: "1080p" }),
        ),
      );
      expect(
        screen.getByRole("button", { name: "Tentar novamente" }),
      ).toBeTruthy();
      expect(consultAction).toHaveBeenCalledTimes(reads);
    } finally {
      clock.mockRestore();
      vi.useRealTimers();
    }
  },
);

test("escolhe a finalidade antes das perguntas específicas e conserva os centavos ao trocar de ramo", async () => {
  const user = userEvent.setup();
  const onConfirm = vi.fn<(request: GuidedRequest) => void>();
  render(<GuidedForm onConfirm={onConfirm} />);
  const submit = screen.getByRole("button", { name: "Encontrar meu PC" });
  const play = screen.getByRole("radio", { name: "Jogar" });
  const study = screen.getByRole("radio", { name: "Estudar e trabalhar" });
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  await user.click(submit);
  expect(document.activeElement).toBe(play);
  expect(play.getAttribute("aria-describedby")).toBe(
    screen.getByText("Escolha a finalidade do PC.").id,
  );
  await user.keyboard("[Space]");
  await user.click(screen.getByRole("radio", { name: /CS2/ }));
  await user.click(screen.getByRole("radio", { name: "Mais FPS" }));
  await user.type(screen.getByRole("textbox"), "4.620,01");
  await user.click(study);
  expect(
    screen.queryByText(/CS2|Valorant|1080p|FPS|Melhor imagem/i),
  ).toBeNull();
  await user.click(submit);
  const daily = screen.getByRole("radio", { name: "Uso cotidiano" });
  expect(document.activeElement).toBe(daily);
  await user.keyboard("[ArrowRight]");
  expect(
    screen.getByRole("radio", { name: "Multitarefa", checked: true }),
  ).toBe(document.activeElement);
  expect(onConfirm).not.toHaveBeenCalled();
  await user.click(submit);
  expect(onConfirm.mock.calls).toEqual([
    [
      {
        purpose: "study-work",
        workload: "multitarefa",
        budgetCents: 462001,
      },
    ],
  ]);
  await user.click(play);
  expect(screen.queryByRole("radio", { name: "Multitarefa" })).toBeNull();
  expect(
    screen.getByRole("radio", { name: /CS2/, checked: false }),
  ).toBeTruthy();
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

test("oculta a recomendação de jogo ao mudar para estudo e permite descartar a edição", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{ game: "cs2", priority: "fluidez", budgetCents: 450000 }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByText("CS2 · Mais FPS · 1080p");
  await user.click(screen.getByRole("radio", { name: "Estudar e trabalhar" }));
  expect(screen.queryByText("CS2 · Mais FPS · 1080p")).toBeNull();
  await user.keyboard("{ArrowLeft}");
  expect(document.activeElement).toBe(
    screen.getByRole("radio", { name: "Jogar" }),
  );
  await user.keyboard("{ArrowRight}");
  await user.click(
    screen.getByRole("button", { name: "Descartar alterações" }),
  );
  expect(screen.getByText("CS2 · Mais FPS · 1080p")).toBeTruthy();
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Configuração atualizada" }),
  );
});

test("a confirmação de uso cotidiano descreve as peças sem termos de jogos", async () => {
  const user = userEvent.setup();
  render(
    <GuidedForm
      initialAnswers={{
        purpose: "study-work",
        workload: "cotidiano",
        budgetCents: 442000,
      }}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(document.body.textContent).not.toMatch(
    /\bjogos?\b|1080p|FPS|CS2|Valorant/i,
  );
});
