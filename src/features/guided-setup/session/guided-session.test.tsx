// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "../consultation/consultation-result";
import { GuidedForm } from "../form/guided-form";
import type { GuidedConsultationAction } from "../schemas";
import { readGuidedAnswers } from "../../recommendations/url-answers";

const answers = {
  game: "cs2",
  priority: "fluidez",
  budgetCents: 450050,
} as const;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.history.replaceState(null, "", "/");
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

test("recarrega a mesma tentativa quando só as respostas confirmadas aparecem na URL", async () => {
  const user = userEvent.setup();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  const view = render(
    <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
  );

  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(window.location.search).toBe(
    "?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
  );

  view.unmount();
  render(
    <GuidedForm
      initialAnswers={readGuidedAnswers(
        new URLSearchParams(window.location.search),
      )}
      consultAction={consultAction}
    />,
  );
  await screen.findByRole("heading", { name: "Configuração recomendada" });

  expect(consultAction.mock.calls).toHaveLength(2);
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test("descarta alterações e desfaz a limpeza sem confirmar outra tentativa", async () => {
  const user = userEvent.setup();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  render(<GuidedForm initialAnswers={answers} consultAction={consultAction} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });

  await user.click(screen.getByRole("radio", { name: "Valorant" }));
  expect(screen.getByText(/Esta recomendação é para CS2/)).toBeTruthy();
  expect(
    screen.getByText(/Esta recomendação é para CS2/).textContent,
  ).toContain("4.500,50");
  await user.click(
    screen.getByRole("button", { name: "Descartar alterações" }),
  );
  expect(
    screen.getByRole<HTMLInputElement>("radio", { name: /CS2/ }).checked,
  ).toBe(true);
  expect(screen.queryByText(/Esta recomendação é para CS2/)).toBeNull();

  await user.click(screen.getByRole("button", { name: "Limpar respostas" }));
  expect(window.location.search).toBe("");
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("");
  expect(
    screen.queryByRole("heading", { name: "Configuração recomendada" }),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: "Desfazer" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test("recarregar antes do limite não renova as 24 horas da tentativa", async () => {
  const user = userEvent.setup();
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  window.history.replaceState(null, "", "/modo-guiado");
  const open = () =>
    render(
      <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
    );
  const first = open();
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  first.unmount();

  now += 86_399_999;
  const recovered = open();
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  recovered.unmount();

  now++;
  open();
  expect(await screen.findByText(/Sua consulta anterior expirou/)).toBeTruthy();
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(consultAction.mock.calls).toHaveLength(2);
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
});

test.each(["ausente", "bloqueado", "inválido"])(
  "usa a URL quando o armazenamento está %s",
  async (mode) => {
    const user = userEvent.setup();
    const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
      toGuidedConsultationResult(await createMockQuery()(request)),
    );
    if (mode === "bloqueado")
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Acesso negado", "SecurityError");
      });
    window.history.replaceState(null, "", "/modo-guiado");
    const first = render(
      <GuidedForm initialAnswers={answers} consultAction={consultAction} />,
    );
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    await screen.findByRole("heading", { name: "Configuração recomendada" });
    first.unmount();
    if (mode === "ausente") window.sessionStorage.clear();
    if (mode === "inválido")
      for (const key of Object.keys(window.sessionStorage))
        window.sessionStorage.setItem(key, "{");

    render(
      <GuidedForm
        initialAnswers={readGuidedAnswers(
          new URLSearchParams(window.location.search),
        )}
        consultAction={consultAction}
      />,
    );
    expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe(
      "4.500,50",
    );
    expect(
      screen.queryByRole("heading", { name: "Configuração recomendada" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
    await screen.findByRole("heading", { name: "Configuração recomendada" });
    expect(consultAction.mock.calls[1]?.[0].attemptId).not.toBe(
      consultAction.mock.calls[0]?.[0].attemptId,
    );
  },
);

async function resumeAfterPageHide(phase: "initial" | "restoring") {
  const pending = Promise.withResolvers<unknown>();
  const result = toGuidedConsultationResult(
    await createMockQuery()({ ...answers, resolution: "1080p" }),
  );
  const consultAction = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue(result);
  if (phase === "restoring") consultAction.mockResolvedValueOnce(result);
  consultAction.mockReturnValueOnce(pending.promise);
  const form = (
    <GuidedForm initialAnswers={answers} consultAction={consultAction} />
  );
  vi.useFakeTimers();
  const view = render(form);
  await act(async () =>
    screen.getByRole("button", { name: "Encontrar meu PC" }).click(),
  );
  if (phase === "restoring") {
    expect(
      screen.getByRole("heading", { name: "Configuração recomendada" }),
    ).toBeTruthy();
    view.unmount();
    await act(async () => {
      render(form);
    });
  }
  expect(
    screen.getByRole("button", { name: /Procurando configuração/ }),
  ).toBeTruthy();
  const calls = consultAction.mock.calls;
  const before = calls.length;
  const signal = calls.at(-1)?.[1];
  expect(signal?.aborted).toBe(false);
  act(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
  });
  expect(signal?.aborted).toBe(true);
  await act(async () => {
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    pending.resolve({ status: "error", reason: "offline" });
  });
  await act(() => vi.advanceTimersByTimeAsync(10_001));
  expect(
    screen.queryByRole("button", { name: /Procurando configuração/ }),
  ).toBeNull();
  expect(calls).toHaveLength(before + 1);
  expect(calls.at(-1)?.[0]).toEqual(calls[0]?.[0]);
  expect(
    screen.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeTruthy();
}

test("retoma a consulta inicial interrompida por pagehide", () =>
  resumeAfterPageHide("initial"));

test("retoma a restauração interrompida por pagehide", () =>
  resumeAfterPageHide("restoring"));

test("desfazer no limite das 24 horas recupera só as respostas", async () => {
  const user = userEvent.setup();
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  render(<GuidedForm initialAnswers={answers} consultAction={consultAction} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  const url = window.location.search;
  now += 86_399_999;
  await user.click(screen.getByRole("button", { name: "Limpar respostas" }));
  now++;
  await user.click(screen.getByRole("button", { name: "Desfazer" }));
  expect(screen.getByText(/Sua consulta anterior expirou/)).toBeTruthy();
  expect(window.location.search).toBe(url);
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("4.500,50");
  expect(
    screen.queryByRole("button", { name: "Ver ofertas das peças" }),
  ).toBeNull();
  expect(consultAction).toHaveBeenCalledTimes(1);
});

test("limpa referências vencidas sem perder a sessão atual nem dados de outra jornada", async () => {
  const user = userEvent.setup();
  let now = Date.now();
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  const form = (
    <GuidedForm initialAnswers={answers} consultAction={consultAction} />
  );
  const view = render(form);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  await screen.findByRole("heading", { name: "Configuração recomendada" });
  const firstId = consultAction.mock.calls[0]?.[0].attemptId;
  if (!firstId) throw new Error("Tentativa ausente");
  const storage = window.sessionStorage;
  const firstKey = Object.keys(storage).find((key) =>
    storage.getItem(key)?.includes(firstId),
  );
  if (!firstKey) throw new Error("Referência ausente");
  storage.setItem("outra-jornada", "preservada");
  now += 1_000;
  await user.click(screen.getByRole("radio", { name: "Valorant" }));
  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  await screen.findByText("Valorant · Mais FPS · 1080p");
  view.unmount();
  now += 86_399_000;
  render(form);
  await screen.findByText("Valorant · Mais FPS · 1080p");
  expect(consultAction.mock.calls[2]?.[0]).toEqual(
    consultAction.mock.calls[1]?.[0],
  );
  expect(storage.getItem(firstKey)).toBe("expired");
  expect(storage.getItem("outra-jornada")).toBe("preservada");
});

test("ocultar durante uma atualização mantém o resultado anterior inerte e retoma a última tentativa", async () => {
  const user = userEvent.setup();
  const pending = Promise.withResolvers<unknown>();
  const consultAction = vi.fn<GuidedConsultationAction>(async ({ request }) =>
    toGuidedConsultationResult(await createMockQuery()(request)),
  );
  render(<GuidedForm initialAnswers={answers} consultAction={consultAction} />);
  await user.click(screen.getByRole("button", { name: "Encontrar meu PC" }));
  const previous = await screen.findByRole("heading", {
    name: "Configuração recomendada",
  });
  await user.click(screen.getByRole("radio", { name: "Valorant" }));
  consultAction.mockReturnValueOnce(pending.promise);
  await user.click(
    screen.getByRole("button", { name: "Atualizar recomendação" }),
  );
  const focus = document.activeElement;
  act(() => {
    window.dispatchEvent(
      new PageTransitionEvent("pagehide", { persisted: true }),
    );
  });
  expect(previous.closest("[inert]")).not.toBeNull();
  expect(document.activeElement).toBe(focus);
  expect(consultAction.mock.calls[1]?.[1].aborted).toBe(true);
  await act(async () => {
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    );
    pending.resolve({ status: "error", reason: "offline" });
  });
  expect(consultAction.mock.calls[2]?.[0]).toEqual(
    consultAction.mock.calls[1]?.[0],
  );
  expect(consultAction.mock.calls[2]?.[0].request).toMatchObject({
    game: "valorant",
  });
  expect(document.body.textContent).not.toContain(
    "Esta recomendação é para CS2",
  );
});
