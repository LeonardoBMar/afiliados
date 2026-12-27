// @vitest-environment jsdom
import { Activity, createElement, type ReactNode } from "react";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { createMockQuery } from "../../../mocks/recommendations";
import { toGuidedConsultationResult } from "./consultation-result";
import type { GuidedConsultationAction } from "../schemas";
import { useGuidedConsultation } from "./use-guided-consultation";

const request = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450000,
} as const;

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function setup() {
  const recommended = toGuidedConsultationResult(
    await createMockQuery()(request),
  );
  if (recommended.status !== "recommended") throw new Error("Torre ausente");
  const consultAction = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue(recommended);
  const onNavigate = vi.fn();
  const { result, unmount } = renderHook(() =>
    useGuidedConsultation({ consultAction, onNavigate }),
  );
  await act(async () => {});
  return { result, unmount, consultAction, onNavigate, recommended };
}

test("substitui uma leitura em andamento, ignora a resposta tardia e não duplica a confirmação", async () => {
  const { result, consultAction, recommended } = await setup();
  const first = Promise.withResolvers<unknown>();
  consultAction.mockReturnValueOnce(first.promise);
  act(() => {
    result.current.confirm(request);
    result.current.confirm(request);
  });
  expect(consultAction).toHaveBeenCalledTimes(1);
  const next = { ...request, budgetCents: 460000 };
  await act(async () => result.current.confirm(next));
  expect(consultAction.mock.calls[0]?.[1].aborted).toBe(true);
  const outcome = result.current.outcome;
  expect(outcome).toMatchObject({ request: next, result: recommended });
  await act(async () => first.resolve({ status: "error", reason: "offline" }));
  expect(result.current.outcome).toEqual(outcome);
  expect(consultAction).toHaveBeenCalledTimes(2);
});

test("restaura a mesma tentativa uma vez e rejeita gravações e reconferências da execução anterior", async () => {
  const { result, consultAction, onNavigate, recommended } = await setup();
  await act(async () => result.current.confirm(request));
  const old = result.current.outcome;
  if (!old) throw new Error("Consulta ausente");
  const selection = {
    revisionToken: crypto.randomUUID(),
    visible: true,
    expanded: ["cpu"],
    needsReview: false,
    confirmedTotalCents: 442000,
    choices: [{ partId: "cpu", offerId: "cpu" }],
  };
  act(() => {
    result.current.saveSelection(old.runId, selection);
    result.current.savePosition({ x: 0, y: 100, focus: "ofertas" });
    result.current.savePosition({ x: 0, y: 180 });
  });
  const restore = Promise.withResolvers<unknown>();
  consultAction.mockReturnValueOnce(restore.promise);
  act(() => {
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(onNavigate).toHaveBeenCalledTimes(1);
  expect(consultAction).toHaveBeenCalledTimes(2);
  expect(consultAction.mock.calls[1]?.[0]).toEqual(
    consultAction.mock.calls[0]?.[0],
  );
  act(() => result.current.savePosition({ x: 0, y: 999 }));
  await act(async () => restore.resolve(recommended));
  expect(result.current.selection).toEqual(selection);
  expect(result.current.outcome?.restore).toEqual({
    position: { x: 0, y: 180, focus: "ofertas" },
  });
  const current = result.current.outcome;
  if (!current) throw new Error("Restauração ausente");
  expect(current.runId).not.toBe(old.runId);
  act(() => {
    result.current.saveSelection(old.runId, { ...selection, visible: false });
    result.current.applyReconfirmation(
      old.attemptId,
      { status: "unavailable" },
      { status: "opened" },
      old.runId,
    );
    result.current.applyReconfirmation(
      crypto.randomUUID(),
      { status: "unavailable" },
      { status: "opened" },
      current.runId,
    );
  });
  expect(result.current.outcome).toEqual(current);
  act(() => result.current.clear());
  expect(result.current.canUndo).toBe(true);
  await act(async () => result.current.undoClear());
  expect(result.current.outcome?.restore).toEqual(current.restore);
  expect(result.current.outcome?.attemptId).toBe(old.attemptId);
});

test("recupera a falha com a mesma tentativa e só cria outra ao consultar novamente", async () => {
  const { result, consultAction } = await setup();
  consultAction.mockResolvedValueOnce({ status: "error", reason: "offline" });
  await act(async () => result.current.confirm(request));
  const id = result.current.outcome?.attemptId;
  expect(id).toBeTruthy();
  await act(async () => result.current.reconsult());
  expect(consultAction).toHaveBeenCalledTimes(1);
  await act(async () => result.current.recover());
  expect(result.current.outcome?.attemptId).toBe(id);
  expect(result.current.outcome?.result.status).toBe("recommended");
  await act(async () => result.current.reconsult());
  expect(result.current.outcome?.attemptId).not.toBe(id);
  expect(consultAction).toHaveBeenCalledTimes(3);
});

test("recuperar no limite de 24 horas expira a tentativa sem consultar de novo", async () => {
  const { result, consultAction } = await setup();
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  consultAction.mockResolvedValueOnce({ status: "error", reason: "offline" });
  await act(async () => result.current.confirm(request));
  clock.mockReturnValue(now + 86_400_000);
  act(() => result.current.recover());
  expect(result.current.expired).toBe(true);
  expect(result.current.outcome).toBeUndefined();
  expect(consultAction).toHaveBeenCalledTimes(1);
});

test.each(["recommended", "service-unavailable"])(
  "não apresenta nem repete a recuperação concluída no limite de 24 horas (%s)",
  async (status) => {
    const { result, consultAction, recommended } = await setup();
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    consultAction.mockResolvedValueOnce({ status: "error", reason: "offline" });
    await act(async () => result.current.confirm(request));
    const pending = Promise.withResolvers<unknown>();
    consultAction.mockReturnValueOnce(pending.promise);
    clock.mockReturnValue(now + 86_399_999);
    act(() => result.current.recover());
    expect(consultAction).toHaveBeenCalledTimes(2);
    clock.mockReturnValue(now + 86_400_000);
    await act(async () =>
      pending.resolve(
        status === "recommended"
          ? recommended
          : { status: "error", reason: "service-unavailable" },
      ),
    );
    expect(consultAction).toHaveBeenCalledTimes(2);
    expect(result.current.expired).toBe(true);
    expect(result.current.outcome).toBeUndefined();
    await act(async () => result.current.confirm(request));
    expect(result.current.outcome?.result.status).toBe("recommended");
    expect(consultAction.mock.calls[2]?.[0].attemptId).not.toBe(
      consultAction.mock.calls[0]?.[0].attemptId,
    );
  },
);

test("preserva o foco de edição quando a leitura pendente termina", async () => {
  const { result, consultAction, recommended } = await setup();
  const pending = Promise.withResolvers<unknown>();
  consultAction.mockReturnValueOnce(pending.promise);
  act(() => result.current.confirm(request));
  act(() => result.current.preserveEditingFocus());
  await act(async () => pending.resolve(recommended));
  expect(result.current.outcome?.shouldFocus).toBe(false);
});

test("só restaura a página persistida da mesma rota e respeita o prazo original ao remontar", async () => {
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  const { result, onNavigate, unmount } = await setup();
  await act(async () => result.current.confirm(request));
  const id = result.current.outcome?.attemptId;
  const url = window.location.href;
  const state: unknown = window.history.state;
  const show = (persisted: boolean) =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted }));
  show(false);
  window.history.replaceState(null, "", "/outra");
  show(true);
  expect(onNavigate).not.toHaveBeenCalled();
  window.history.replaceState(state, "", url);
  await act(async () => {
    show(true);
  });
  expect(onNavigate).toHaveBeenCalledTimes(1);
  expect(result.current.outcome?.attemptId).toBe(id);
  unmount();
  show(true);
  expect(onNavigate).toHaveBeenCalledTimes(1);
  clock.mockReturnValue(now + 86_400_000);
  const expired = await setup();
  expect(expired.result.current.expired).toBe(true);
  expect(expired.onNavigate).toHaveBeenCalledWith(
    expect.objectContaining({ game: "cs2" }),
  );
  expect(expired.consultAction).not.toHaveBeenCalled();
});

test("distingue o push da própria consulta de outra entrada e descarta eventos após desmontar", async () => {
  const navigation = Object.assign(new EventTarget(), {
    currentEntry: { key: "first" },
  });
  vi.stubGlobal("navigation", navigation);
  const change = (navigationType: string) => {
    navigation.dispatchEvent(
      Object.assign(new Event("currententrychange"), { navigationType }),
    );
  };
  const { result, onNavigate, consultAction, unmount } = await setup();
  await act(async () => result.current.confirm(request));
  const id = result.current.outcome?.attemptId;
  await act(async () => change("push"));
  expect(onNavigate).not.toHaveBeenCalled();
  navigation.currentEntry.key = "second";
  await act(async () => change("replace"));
  expect(onNavigate).not.toHaveBeenCalled();
  await act(async () => result.current.reconsult());
  expect(result.current.outcome?.attemptId).not.toBe(id);
  navigation.currentEntry.key = "first";
  await act(async () => {
    change("push");
    expect(onNavigate).not.toHaveBeenCalled();
  });
  expect(result.current.outcome?.attemptId).toBe(id);
  expect(consultAction).toHaveBeenCalledTimes(3);
  navigation.currentEntry.key = "third";
  await act(async () => {
    change("push");
    unmount();
  });
  expect(onNavigate).toHaveBeenCalledTimes(1);
});

test("ignora desfazer sem recomendação e impede repetir uma restauração vencida", async () => {
  const { result, consultAction, onNavigate } = await setup();
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  act(() => result.current.clear());
  consultAction.mockResolvedValueOnce({ status: "unavailable" });
  await act(async () => result.current.confirm(request));
  act(() => result.current.clear());
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.undoClear());
  expect(onNavigate).not.toHaveBeenCalled();
  await act(async () => result.current.confirm(request));
  act(() => result.current.clear());
  expect(result.current.canUndo).toBe(true);
  clock.mockReturnValue(now + 86_400_000);
  act(() => result.current.undoClear());
  expect(result.current.expired).toBe(true);
  expect(result.current.canUndo).toBe(false);
  act(() => result.current.undoClear());
  expect(result.current.expired).toBe(true);
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(request);
  expect(consultAction).toHaveBeenCalledTimes(2);
});

test("ao reativar o formulário preservado, lê a nova entrada sem repetir a consulta inicial", async () => {
  const onNavigate = vi.fn();
  const consultAction = vi
    .fn<GuidedConsultationAction>()
    .mockResolvedValue({ status: "unavailable" });
  let hidden = false;
  const { result, rerender } = renderHook(
    () => useGuidedConsultation({ consultAction, onNavigate }),
    {
      wrapper: (props: { children: ReactNode }) =>
        createElement(Activity, {
          mode: hidden ? "hidden" : "visible",
          ...props,
        }),
    },
  );
  await act(async () => result.current.confirm(request));
  expect(onNavigate).not.toHaveBeenCalled();
  expect(result.current.outcome?.result.status).toBe("unavailable");
  hidden = true;
  rerender();
  window.history.replaceState(null, "", "/?jogo=valorant");
  hidden = false;
  await act(async () => rerender());
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ game: "valorant" }),
  );
  expect(result.current.confirmed).toBeNull();
  expect(consultAction).toHaveBeenCalledTimes(1);
});

test("remontar com a sessão válida recupera a tentativa uma vez mesmo em Strict Mode", async () => {
  const { result, consultAction, unmount } = await setup();
  await act(async () => result.current.confirm(request));
  const id = result.current.outcome?.attemptId;
  unmount();
  const onNavigate = vi.fn();
  const restored = renderHook(
    () => useGuidedConsultation({ consultAction, onNavigate }),
    { reactStrictMode: true },
  );
  await act(async () => {});
  expect(restored.result.current.outcome?.attemptId).toBe(id);
  expect(restored.result.current.outcome?.restore).toBeDefined();
  expect(onNavigate).toHaveBeenCalledTimes(1);
  expect(consultAction).toHaveBeenCalledTimes(2);
});

test("reconsultar cria nova tentativa após orçamento insuficiente ou indisponível e ignora enquanto pendente ou inativo", async () => {
  const { result, consultAction } = await setup();
  act(() => result.current.reconsult());
  expect(consultAction).not.toHaveBeenCalled();

  const pending = Promise.withResolvers<unknown>();
  consultAction.mockReturnValueOnce(pending.promise);
  act(() => result.current.confirm(request));
  act(() => result.current.reconsult());
  expect(consultAction).toHaveBeenCalledTimes(1);

  await act(async () =>
    pending.resolve({
      status: "over-budget",
      minimumCents: 500000,
      missingCents: 50000,
    }),
  );
  const firstId = result.current.outcome?.attemptId;
  expect(firstId).toBeTruthy();

  consultAction.mockResolvedValueOnce({ status: "unavailable" });
  await act(async () => result.current.reconsult());
  const secondId = result.current.outcome?.attemptId;
  expect(secondId).toBeTruthy();
  expect(secondId).not.toBe(firstId);

  await act(async () => result.current.reconsult());
  const thirdId = result.current.outcome?.attemptId;
  expect(thirdId).toBeTruthy();
  expect(thirdId).not.toBe(secondId);
  expect(consultAction).toHaveBeenCalledTimes(3);
});

test("mantém o resultado anterior visível durante substituições consecutivas e recupera 1ms antes de 24h", async () => {
  const { result, consultAction, recommended } = await setup();
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);

  await act(async () => result.current.confirm(request));
  const initialOutcome = result.current.outcome;
  expect(initialOutcome?.result.status).toBe("recommended");

  const second = Promise.withResolvers<unknown>();
  const third = Promise.withResolvers<unknown>();
  consultAction
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(third.promise);

  act(() => {
    result.current.confirm({ ...request, budgetCents: 460000 });
  });
  expect(result.current.outcome).toEqual(initialOutcome);
  expect(result.current.wait).toBe("initial");

  act(() => {
    result.current.confirm({ ...request, budgetCents: 470000 });
  });
  expect(consultAction.mock.calls[1]?.[1].aborted).toBe(true);
  expect(result.current.outcome).toEqual(initialOutcome);

  await act(async () => third.resolve({ status: "error", reason: "offline" }));
  const failedId = result.current.outcome?.attemptId;
  expect(result.current.outcome?.result.status).toBe("error");

  clock.mockReturnValue(now + 86_399_999);
  consultAction.mockResolvedValueOnce(recommended);
  await act(async () => result.current.recover());
  expect(result.current.outcome?.attemptId).toBe(failedId);
  expect(result.current.outcome?.result.status).toBe("recommended");
});

test("aplica reconferência válida preservando hasOpened e permite desfazer limpeza com seleção salva", async () => {
  const { result, consultAction, recommended } = await setup();
  await act(async () => result.current.confirm(request));
  const initial = result.current.outcome;
  if (!initial) throw new Error("Consulta ausente");

  const selection = {
    revisionToken: crypto.randomUUID(),
    visible: true,
    expanded: ["cpu"],
    needsReview: false,
    confirmedTotalCents: 442000,
    choices: [{ partId: "cpu", offerId: "cpu" }],
  };
  act(() => {
    result.current.saveSelection(initial.runId, selection);
    result.current.applyReconfirmation(
      initial.attemptId,
      recommended,
      { status: "opened" },
      initial.runId,
    );
  });
  expect(result.current.outcome).toMatchObject({
    hasOpened: true,
    shouldFocus: false,
    lastExit: { status: "opened" },
  });

  act(() => {
    result.current.applyReconfirmation(
      initial.attemptId,
      { status: "unavailable" },
      { status: "blocked", reasons: ["unavailable"] },
      initial.runId,
    );
  });
  expect(result.current.outcome).toMatchObject({
    hasOpened: true,
    shouldFocus: true,
    result: { status: "unavailable" },
    lastExit: { status: "blocked", reasons: ["unavailable"] },
  });

  act(() => result.current.clear());
  expect(result.current.canUndo).toBe(true);
  await act(async () => result.current.undoClear());
  expect(result.current.outcome?.attemptId).toBe(initial.attemptId);
  expect(consultAction).toHaveBeenCalledTimes(2);
});
