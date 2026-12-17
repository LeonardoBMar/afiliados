// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { GuidedOffers } from "./guided-offers";
import { guidedReconfirmationResultSchema } from "../reconfirmation/reconfirmation-schemas";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

async function compare({
  alternativeCents,
  withToken = true,
}: { alternativeCents?: number; withToken?: boolean } = {}) {
  const user = userEvent.setup();
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  } as const;
  const result = toGuidedConsultationResult(
    await createMockQuery("available")(request),
    withToken ? crypto.randomUUID() : undefined,
  );
  if (result.status !== "recommended") throw new Error("Torre ausente");
  if (alternativeCents !== undefined) {
    const alternative = result.configuration.items.find(
      (part) => part.id === "cpu",
    )?.offers[1];
    if (!alternative) throw new Error("Oferta alternativa ausente");
    alternative.pixCents = alternativeCents;
  }
  const recheck = vi.fn<(init: RequestInit) => Promise<Response>>();
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    url === "/api/modo-guiado/metricas"
      ? Promise.resolve(Response.json({}))
      : recheck(init),
  );
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const context = {
    scope: crypto.randomUUID(),
    scenario: "available" as const,
    submission: { attemptId: crypto.randomUUID(), request },
    apply: vi.fn(),
  };
  const offers = (editing: boolean) => (
    <GuidedOffers
      configuration={result.configuration}
      budgetCents={request.budgetCents}
      exitContext={context}
      disabled={editing}
    />
  );
  const view = render(offers(false));
  await user.click(
    screen.getByRole("button", { name: "Ver ofertas das peças" }),
  );
  const ssd = within(screen.getByRole("article", { name: /SSD NVMe/ }));
  const exit = ssd.getByRole<HTMLButtonElement>("button", {
    name: /Ir para Loja A/,
  });
  const approval = {
    status: "approved",
    affiliate: false,
    destination: "/modo-guiado/saida",
    result: structuredClone(result),
  };
  return {
    user,
    recheck,
    open,
    exit,
    approval,
    context,
    edit: (editing: boolean) => view.rerender(offers(editing)),
  };
}

test.each([
  "revisão",
  "quantidade",
  "vendedor",
  "nome da loja",
  "oferta",
  "afiliação",
  "afiliação do destino",
])(
  "bloqueia aprovação com total idêntico e divergência de %s",
  async (change) => {
    const { user, recheck, open, exit, approval, context } = await compare();
    const { configuration } = approval.result;
    const memory = configuration.items.find((part) => part.id === "memory");
    if (!memory) throw new Error("Memória ausente");
    const offer = memory.offers[0];
    switch (change) {
      case "revisão":
        configuration.revision++;
        break;
      case "quantidade":
        memory.quantity++;
        break;
      case "vendedor":
        offer.storeId = "outro-vendedor";
        break;
      case "nome da loja":
        offer.store = "Outra loja";
        break;
      case "oferta":
        offer.id = "outra-oferta";
        break;
      case "afiliação":
        offer.affiliate = !offer.affiliate;
        break;
      case "afiliação do destino":
        approval.affiliate = true;
        break;
    }
    recheck.mockResolvedValueOnce(
      Response.json(guidedReconfirmationResultSchema.parse(approval)),
    );
    await user.click(exit);
    const warning = await screen.findByRole("heading", {
      name: "Saída interrompida",
    });
    expect(document.activeElement).toBe(warning);
    expect(exit.disabled).toBe(true);
    expect(open).not.toHaveBeenCalled();
    expect(context.apply).toHaveBeenCalledWith(
      context.submission.attemptId,
      expect.anything(),
      { status: "failed", reason: "reconfirmation" },
    );
  },
);

test.each(["aprovação", "erro"])(
  "ignora %s da saída cancelada enquanto outra está pendente",
  async (late) => {
    const { user, recheck, open, exit, approval, context, edit } =
      await compare();
    const first = Promise.withResolvers<Response>();
    const second = Promise.withResolvers<Response>();
    recheck
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    await user.click(exit);
    edit(true);
    edit(false);
    await user.click(exit);
    expect(recheck).toHaveBeenCalledTimes(2);
    await act(async () => {
      if (late === "aprovação") first.resolve(Response.json(approval));
      else first.reject(new Error("Falha tardia"));
    });
    expect(screen.getByText(/Conferindo as ofertas/)).toBeTruthy();
    expect(exit.disabled).toBe(true);
    expect(context.apply).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    await act(async () => second.resolve(Response.json(approval)));
    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Permita a abertura/)).toBeTruthy();
  },
);

async function expandProcessor(user: ReturnType<typeof userEvent.setup>) {
  const processor = within(
    screen.getByRole("article", { name: /Processador A/ }),
  );
  await user.click(
    processor.getByRole("button", { name: /Ver mais 1 oferta/ }),
  );
  return processor;
}

test("voltar ao menor total não dispensa a revisão comercial da torre", async () => {
  const { user, recheck, open, exit, approval } = await compare();
  const processor = await expandProcessor(user);
  await user.click(processor.getByRole("radio", { name: /Loja B/ }));
  expect(exit.disabled).toBe(true);
  await user.click(screen.getByRole("button", { name: "Confirmar escolha" }));
  recheck.mockResolvedValueOnce(
    Response.json({
      status: "blocked",
      reason: "conditions-changed",
      changes: [{ partId: "memory", reason: "destination" }],
      result: approval.result,
    }),
  );
  await user.click(exit);
  expect(screen.getByText(/o destino mudou/)).toBeTruthy();
  await user.click(
    screen.getByRole("button", { name: "Voltar ao menor total" }),
  );
  expect(
    processor.getByRole<HTMLInputElement>("radio", { name: /Loja A/ }).checked,
  ).toBe(true);
  expect(exit.disabled).toBe(true);
  await user.click(
    screen.getByRole("button", { name: "Confirmar novas condições" }),
  );
  expect(exit.disabled).toBe(false);
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Totais da comparação" }),
  );
  expect(recheck).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
});

test("uma soma insegura mantém a loja e o total anteriores", async () => {
  const { user, recheck, open } = await compare({
    alternativeCents: Number.MAX_SAFE_INTEGER,
  });
  const processor = await expandProcessor(user);
  const total = screen.getByRole("status", { name: "Totais da comparação" });
  const before = total.textContent;
  await user.click(processor.getByRole("radio", { name: /Loja B/ }));
  expect(screen.getByRole("alert").textContent).toMatch(/alto demais/);
  expect(
    processor.getByRole<HTMLInputElement>("radio", { name: /Loja A/ }).checked,
  ).toBe(true);
  expect(total.textContent).toBe(before);
  expect(
    screen.queryByRole("button", { name: "Confirmar escolha" }),
  ).toBeNull();
  expect(open).not.toHaveBeenCalled();
  expect(recheck).not.toHaveBeenCalled();
});

test("sem referência de revisão, escolher e confirmar uma loja não libera a saída", async () => {
  const { user, exit, recheck, open } = await compare({ withToken: false });
  const processor = await expandProcessor(user);
  await user.click(processor.getByRole("radio", { name: /Loja B/ }));
  await user.click(screen.getByRole("button", { name: "Confirmar escolha" }));
  expect(exit.disabled).toBe(true);
  expect(
    processor.getByRole<HTMLButtonElement>("button", { name: /Ir para Loja B/ })
      .disabled,
  ).toBe(true);
  expect(recheck).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});

test("reconferir sem sair devolve o foco e trocar de loja invalida o aviso de aprovação", async () => {
  const { user, exit, recheck, open, approval } = await compare();
  recheck
    .mockRejectedValueOnce(new Error("Sem conexão"))
    .mockResolvedValueOnce(Response.json(approval));
  await user.click(exit);
  await user.click(screen.getByRole("button", { name: "Conferir novamente" }));
  expect(screen.getByText(/Condições conferidas/)).toBeTruthy();
  expect(document.activeElement).toBe(exit);
  const processor = await expandProcessor(user);
  await user.click(processor.getByRole("radio", { name: /Loja B/ }));
  expect(screen.queryByText(/Condições conferidas/)).toBeNull();
  expect(exit.disabled).toBe(true);
  expect(open).not.toHaveBeenCalled();
  expect(recheck).toHaveBeenCalledTimes(2);
});

test("interrompe a reconferência aos 10 segundos e permite repetir sem abrir a loja", async () => {
  const { user, exit, recheck, open, approval, context } = await compare();
  recheck.mockImplementationOnce(({ signal }) => {
    if (!signal) throw new Error("Reconferência sem sinal de cancelamento");
    return new Promise<Response>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), {
        once: true,
      });
    });
  });

  vi.useFakeTimers();
  // O relógio virtual do Vitest não avança o temporizador nativo de AbortSignal.
  const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(
      () => controller.abort(new DOMException("Timeout", "TimeoutError")),
      ms,
    );
    return controller.signal;
  });
  try {
    act(() => exit.click());
    await act(() => vi.advanceTimersByTimeAsync(9_999));
    expect(screen.getByText(/Conferindo as ofertas/)).toBeTruthy();
    expect(exit.disabled).toBe(true);
    expect(context.apply).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.queryByText(/Conferindo as ofertas/)).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Saída interrompida" }),
    );
    expect(exit.disabled).toBe(true);
    expect(context.apply).toHaveBeenCalledWith(
      context.submission.attemptId,
      expect.anything(),
      { status: "failed", reason: "reconfirmation" },
    );
    expect(recheck).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  } finally {
    timeout.mockRestore();
    vi.useRealTimers();
  }

  recheck.mockResolvedValueOnce(Response.json(approval));
  await user.click(screen.getByRole("button", { name: "Conferir novamente" }));
  expect(recheck).toHaveBeenCalledTimes(2);
  expect(recheck.mock.calls[1]?.[0].body).toEqual(
    recheck.mock.calls[0]?.[0].body,
  );
  expect(exit.disabled).toBe(false);
  expect(document.activeElement).toBe(exit);
  expect(open).not.toHaveBeenCalled();
});

test("duas ativações imediatas em peças diferentes reconferem apenas a primeira", async () => {
  const { exit, recheck, open, approval, context } = await compare();
  const processor = within(
    screen.getByRole("article", { name: /Processador A/ }),
  );
  const other = processor.getByRole<HTMLButtonElement>("button", {
    name: /Ir para Loja A/,
  });
  const pending = Promise.withResolvers<Response>();
  recheck.mockReturnValue(pending.promise);
  expect(exit.disabled).toBe(false);
  expect(other.disabled).toBe(false);

  // Os dois cliques chegam antes de o React renderizar os botões desabilitados.
  act(() => {
    exit.click();
    other.click();
  });

  expect(recheck).toHaveBeenCalledTimes(1);
  expect(recheck.mock.calls[0]?.[0].body).toContain('"targetPartId":"storage"');
  expect(exit.disabled).toBe(true);
  expect(other.disabled).toBe(true);
  expect(open).not.toHaveBeenCalled();
  await act(async () => pending.resolve(Response.json(approval)));
  expect(open).toHaveBeenCalledTimes(1);
  expect(context.apply).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Permita a abertura/)).toBeTruthy();
});

test("recolher e reabrir a peça preserva a loja pendente, o aviso de afiliado e o foco da revisão", async () => {
  const { user, recheck, open } = await compare();
  const processor = await expandProcessor(user);
  const toggle = processor.getByRole("button", {
    name: "Ocultar outras ofertas",
    expanded: true,
  });
  expect(toggle.getAttribute("aria-controls")).toBe(
    processor.getByRole("group").id,
  );
  const alternative = processor.getByRole("radio", {
    name: /Escolher Loja B/,
    description: /1\.130,00.*PIX.*Brasília.*Link de afiliado.*comissão/,
  });
  await user.click(alternative);
  await user.click(toggle);
  expect(processor.queryByRole("radio")).toBeNull();
  expect(processor.queryByText("Loja A (simulação)")).toBeNull();
  const selected = processor.getByRole<HTMLButtonElement>("button", {
    name: /Ir para Loja B/,
    description: /Link de afiliado.*comissão/,
  });
  expect(selected.disabled).toBe(true);
  await user.click(
    processor.getByRole("button", {
      name: "Ver mais 1 oferta",
      expanded: false,
    }),
  );
  expect(
    processor.getByRole("radio", { name: /Escolher Loja B/, checked: true }),
  ).toBeTruthy();
  await user.click(
    processor.getByRole("button", { name: /Revisar total de .*4\.530,00/ }),
  );
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: "Totais da comparação" }),
  );
  expect(selected.disabled).toBe(true);
  expect(recheck).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});

test("editar as respostas suspende a seleção de loja sem perder a escolha anterior", async () => {
  const { user, edit, exit } = await compare();
  const processor = await expandProcessor(user);
  const choice = processor.getByRole<HTMLInputElement>("radio", {
    name: /Escolher Loja B/,
  });
  edit(true);
  expect(choice.disabled).toBe(true);
  expect(exit.disabled).toBe(true);
  await user.click(choice);
  expect(choice.checked).toBe(false);
  edit(false);
  expect(choice.disabled).toBe(false);
  expect(exit.disabled).toBe(false);
  expect(
    processor.getByRole("radio", { name: /Escolher Loja A/, checked: true }),
  ).toBeTruthy();
});

test("uma falha congela a loja e permite só reconferir, inclusive depois de editar e voltar", async () => {
  const { user, exit, recheck, edit, approval, open } = await compare();
  const processor = await expandProcessor(user);
  const alternative = processor.getByRole<HTMLInputElement>("radio", {
    name: /Loja B/,
  });
  const pending = Promise.withResolvers<Response>();
  recheck
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(Response.json(approval));
  await user.click(exit);
  expect(alternative.disabled).toBe(true);
  expect(exit.disabled).toBe(true);
  await act(async () => pending.reject(new Error("Sem conexão")));
  const retry = screen.getByRole<HTMLButtonElement>("button", {
    name: "Conferir novamente",
  });
  expect(alternative.disabled).toBe(true);
  expect(exit.disabled).toBe(true);
  expect(retry.disabled).toBe(false);
  edit(true);
  expect(retry.disabled).toBe(true);
  await user.click(retry);
  expect(recheck).toHaveBeenCalledTimes(1);
  edit(false);
  await user.click(retry);
  expect(alternative.disabled).toBe(false);
  expect(exit.disabled).toBe(false);
  expect(open).not.toHaveBeenCalled();
});

test("editar durante a confirmação de acréscimo impede confirmar e redefinir até voltar", async () => {
  const { user, exit, edit, recheck } = await compare();
  const processor = await expandProcessor(user);
  await user.click(processor.getByRole("radio", { name: /Loja B/ }));
  const confirm = screen.getByRole<HTMLButtonElement>("button", {
    name: "Confirmar escolha",
  });
  const reset = screen.getByRole<HTMLButtonElement>("button", {
    name: "Voltar ao menor total",
  });
  edit(true);
  expect(confirm.disabled).toBe(true);
  expect(reset.disabled).toBe(true);
  edit(false);
  expect(confirm.disabled).toBe(false);
  expect(reset.disabled).toBe(false);
  expect(exit.disabled).toBe(true);
  await user.click(confirm);
  expect(exit.disabled).toBe(false);
  expect(recheck).not.toHaveBeenCalled();
});
