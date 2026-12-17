// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode, useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { GuidedResult } from "./guided-result";
import type { GuidedConsultationResult } from "../schemas";
import type { ExitContext, ExitOutcome } from "../offers/use-guided-exit";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function recovery() {
  const user = userEvent.setup();
  const request = {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 450000,
  } as const;
  const initial = toGuidedConsultationResult(
    await createMockQuery("available")(request),
    crypto.randomUUID(),
  );
  if (initial.status !== "recommended") throw new Error("Torre ausente");
  const submission = { attemptId: crypto.randomUUID(), request };
  const read = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", read);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const apply = vi.fn<ExitContext["apply"]>();
  const onReconsult = vi.fn();
  const demo = {
    scope: crypto.randomUUID(),
    scenario: "available" as const,
    submission,
  };
  function Panel({ editing = false }) {
    const [result, setResult] = useState<GuidedConsultationResult>(initial);
    const [exit, setExit] = useState<ExitOutcome>();
    return (
      <GuidedResult
        restoring
        result={result}
        budgetCents={request.budgetCents}
        profile="CS2 · Fluidez · 1080p"
        offersDisabled={editing}
        shouldFocus
        exitStopped={
          exit?.status === "blocked" && result.status !== "recommended"
        }
        exitContext={{
          ...demo,
          apply(id, updated, outcome) {
            apply(id, updated, outcome);
            setResult(updated);
            setExit(outcome);
          },
        }}
        onReconsult={onReconsult}
        onRecover={vi.fn()}
        onEdit={vi.fn()}
        onEditBudget={vi.fn()}
      />
    );
  }
  const approval = {
    status: "approved",
    destination: "/modo-guiado/saida",
    affiliate: false,
    result: initial,
  };
  return { user, read, open, apply, onReconsult, submission, approval, Panel };
}

test("a restauração expira aos 10 segundos e permite conferir novamente sem sair da página", async () => {
  const { Panel, read, apply, approval, open, user, onReconsult, submission } =
    await recovery();
  const pending = Promise.withResolvers<Response>();
  read
    .mockImplementationOnce((_, init) => {
      init?.signal?.addEventListener(
        "abort",
        () => pending.reject(init.signal?.reason),
        { once: true },
      );
      return pending.promise;
    })
    .mockResolvedValueOnce(Response.json(approval));
  vi.useFakeTimers();
  // O relógio virtual do Vitest não avança o temporizador nativo de AbortSignal.
  vi.spyOn(AbortSignal, "timeout").mockImplementationOnce((ms) => {
    const controller = new AbortController();
    setTimeout(
      () => controller.abort(new DOMException("Timeout", "TimeoutError")),
      ms,
    );
    return controller.signal;
  });
  render(<Panel />);
  await act(() => vi.advanceTimersByTimeAsync(0));
  const signal = read.mock.calls[0]?.[1]?.signal;
  await act(() => vi.advanceTimersByTimeAsync(9_999));
  expect(signal?.aborted).toBe(false);
  expect(screen.getByRole("status").textContent).toMatch(
    /Conferindo as ofertas/,
  );
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(signal?.aborted).toBe(true);
  expect(signal?.reason).toMatchObject({ name: "TimeoutError" });
  expect(document.activeElement).toBe(
    screen.getByRole("heading", {
      name: "Não conseguimos recuperar as ofertas",
    }),
  );
  expect(
    screen.queryByRole("button", { name: "Ver ofertas das peças" }),
  ).toBeNull();
  expect(apply).not.toHaveBeenCalled();
  expect(read).toHaveBeenCalledTimes(1);
  vi.useRealTimers();
  await user.click(screen.getByRole("button", { name: "Conferir novamente" }));
  await screen.findByRole("button", { name: "Ver ofertas das peças" });
  expect(read).toHaveBeenCalledTimes(2);
  expect(read.mock.calls[1]?.[1]?.signal?.aborted).toBe(false);
  expect(apply).toHaveBeenCalledTimes(1);
  expect(apply).toHaveBeenCalledWith(submission.attemptId, approval.result, {
    status: "verified",
  });
  expect(onReconsult).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});

test("aguarda a reconferência sem mostrar a torre antiga e aplica uma única aprovação em modo estrito", async () => {
  const { Panel, read, apply, submission, approval, open } = await recovery();
  const pending = Promise.withResolvers<Response>();
  read.mockReturnValue(pending.promise);
  render(
    <StrictMode>
      <Panel />
    </StrictMode>,
  );
  expect(screen.getByRole("status").textContent).toMatch(
    /Conferindo as ofertas/,
  );
  expect(
    screen.queryByRole("button", { name: "Ver ofertas das peças" }),
  ).toBeNull();
  await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
  await act(async () => pending.resolve(Response.json(approval)));
  expect(
    screen.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeTruthy();
  expect(apply).toHaveBeenCalledTimes(1);
  expect(apply).toHaveBeenCalledWith(submission.attemptId, approval.result, {
    status: "verified",
  });
  expect(open).not.toHaveBeenCalled();
});

test("uma falha permite repetir a mesma conferência, sem criar nova consulta ou abrir uma aba", async () => {
  const { Panel, read, apply, approval, open, onReconsult, user } =
    await recovery();
  read
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(approval));
  const view = render(<Panel />);
  const title = await screen.findByRole("heading", {
    name: "Não conseguimos recuperar as ofertas",
    description: /Confira novamente/,
  });
  expect(document.activeElement).toBe(title);
  expect(apply).not.toHaveBeenCalled();
  const retry = screen.getByRole<HTMLButtonElement>("button", {
    name: "Conferir novamente",
  });
  const restart = screen.getByRole<HTMLButtonElement>("button", {
    name: "Consultar novamente",
  });
  view.rerender(<Panel editing />);
  expect(retry.disabled).toBe(true);
  expect(restart.disabled).toBe(true);
  view.rerender(<Panel />);
  await user.click(retry);
  await screen.findByRole("button", { name: "Ver ofertas das peças" });
  expect(read).toHaveBeenCalledTimes(2);
  expect(read.mock.calls[1]?.[1]?.body).toEqual(read.mock.calls[0]?.[1]?.body);
  expect(apply).toHaveBeenCalledTimes(1);
  expect(onReconsult).not.toHaveBeenCalled();
  expect(open).not.toHaveBeenCalled();
});

test("consultar novamente após uma resposta inválida não repete a restauração", async () => {
  const { Panel, read, apply, onReconsult, user } = await recovery();
  read.mockResolvedValue(Response.json({ status: "approved" }));
  render(<Panel />);
  await user.click(
    await screen.findByRole("button", { name: "Consultar novamente" }),
  );
  expect(onReconsult).toHaveBeenCalledTimes(1);
  expect(read).toHaveBeenCalledTimes(1);
  expect(apply).not.toHaveBeenCalled();
});

test.each(["aprovação", "falha"])(
  "cancela ao desmontar e ignora %s tardia",
  async (late) => {
    const { Panel, read, apply, approval } = await recovery();
    const pending = Promise.withResolvers<Response>();
    read.mockReturnValue(pending.promise);
    const view = render(<Panel />);
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    const signal = read.mock.calls[0]?.[1]?.signal;
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => {
      if (late === "aprovação") pending.resolve(Response.json(approval));
      else pending.reject(new Error("Falha de rede"));
    });
    expect(apply).not.toHaveBeenCalled();
  },
);

test.each([
  [
    "Orçamento insuficiente",
    { status: "over-budget", minimumCents: 450001, missingCents: 1 },
  ],
  [
    "Configuração indisponível",
    { status: "unavailable", reason: "no-complete-offers" },
  ],
] as const)(
  "ao restaurar, anuncia a mudança e foca o novo resultado de %s",
  async (name, result) => {
    const { Panel, read, open } = await recovery();
    read.mockResolvedValue(
      Response.json({ status: "blocked", reason: result.status, result }),
    );
    render(<Panel />);
    const title = await screen.findByRole("heading", {
      name,
      description: /As condições mudaram/,
    });
    expect(document.activeElement).toBe(title);
    expect(
      screen.queryByRole("button", { name: "Ver ofertas das peças" }),
    ).toBeNull();
    expect(open).not.toHaveBeenCalled();
  },
);

test("traz o título para a área visível quando o painel não cabe na tela", async () => {
  const { Panel, read, approval } = await recovery();
  read.mockResolvedValue(Response.json(approval));
  const scroll = vi.fn();
  const view = render(
    <div
      onFocus={({ target }) => {
        if (target instanceof HTMLHeadingElement) {
          vi.spyOn(target, "getBoundingClientRect").mockReturnValue(
            new DOMRect(0, window.innerHeight, 100, 24),
          );
          target.scrollIntoView = scroll;
        }
      }}
    >
      <Panel />
    </div>,
  );
  const heading = await screen.findByRole("heading", {
    name: "Configuração recomendada",
  });
  expect(document.activeElement).toBe(heading);
  expect(scroll).toHaveBeenCalledWith({ block: "nearest" });
  view.unmount();
});
