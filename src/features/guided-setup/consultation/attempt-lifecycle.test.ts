import { describe, expect, it } from "vitest";
import type {
  GuidedDemoContext,
  GuidedSavedSelection,
  GuidedSession,
} from "../session/guided-session";
import {
  decideClear,
  decideDisplay,
  decideConfirmation,
  decideNavigation,
  shouldReadEntry,
  decideReconfirmation,
  decideReconsult,
  decideRecovery,
  decideSavePosition,
  decideSaveSelection,
  decideUndoClear,
  type ActiveAttempt,
} from "./attempt-lifecycle";

const oneDayMs = 24 * 60 * 60 * 1000;
const baseNow = 1_797_200_000_000;

const baseRequest = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450000,
} as const;

const demoContext: GuidedDemoContext = {
  scope: "00000000-0000-4000-8000-000000000000",
  scenario: "available",
};

const savedSelection: GuidedSavedSelection = {
  revisionToken: "00000000-0000-4000-8000-000000000999",
  visible: true,
  expanded: ["cpu"],
  needsReview: false,
  confirmedTotalCents: 442000,
  choices: [{ partId: "cpu", offerId: "offer-cpu" }],
};

function makeSession(overrides: Partial<GuidedSession> = {}): GuidedSession {
  return {
    entryKey: "entry-1",
    submission: {
      attemptId: "00000000-0000-4000-8000-000000000001",
      request: baseRequest,
    },
    startedAt: baseNow,
    ...overrides,
  };
}

function makeAttempt(overrides: Partial<ActiveAttempt> = {}): ActiveAttempt {
  return {
    runId: 1,
    session: makeSession(),
    restoring: false,
    status: "recommended",
    ...overrides,
  };
}

describe("decideConfirmation", () => {
  it("inicia nova tentativa quando não há tentativa ativa ou quando respostas mudam", () => {
    expect(
      decideConfirmation(
        null,
        baseRequest,
        demoContext,
        "00000000-0000-4000-8000-000000000001",
      ),
    ).toEqual({
      type: "start-new",
      request: baseRequest,
      demo: { ...demoContext, scope: "00000000-0000-4000-8000-000000000001" },
    });

    const current = makeAttempt({
      session: makeSession({
        demo: { ...demoContext, scope: "00000000-0000-4000-8000-000000000002" },
      }),
    });
    const nextRequest = { ...baseRequest, budgetCents: 460000 };
    expect(
      decideConfirmation(
        current,
        nextRequest,
        demoContext,
        "00000000-0000-4000-8000-000000000003",
      ),
    ).toEqual({
      type: "start-new",
      request: nextRequest,
      demo: { ...demoContext, scope: "00000000-0000-4000-8000-000000000002" },
    });
  });

  it("ignora confirmação duplicada com as mesmas respostas", () => {
    const current = makeAttempt({ status: "pending" });
    expect(decideConfirmation(current, baseRequest)).toEqual({
      type: "ignore",
    });
  });
});

describe("decideReconsult", () => {
  it.each(["recommended", "over-budget", "unavailable"] as const)(
    "permite nova tentativa quando o status atual é %s",
    (status) => {
      const current = makeAttempt({ status });
      expect(
        decideReconsult(
          current,
          demoContext,
          "00000000-0000-4000-8000-000000000004",
        ),
      ).toEqual({
        type: "start-new",
        request: baseRequest,
        demo: { ...demoContext, scope: "00000000-0000-4000-8000-000000000004" },
      });
    },
  );

  it("ignora reconsulta quando não há tentativa ativa, está pendente ou em erro", () => {
    expect(decideReconsult(null)).toEqual({ type: "ignore" });
    expect(decideReconsult(makeAttempt({ status: "pending" }))).toEqual({
      type: "ignore",
    });
    expect(decideReconsult(makeAttempt({ status: "error" }))).toEqual({
      type: "ignore",
    });
  });
});

describe("decideRecovery", () => {
  it("ignora recuperação fora do estado de erro", () => {
    expect(decideRecovery(null, baseNow)).toEqual({ type: "ignore" });
    expect(decideRecovery(makeAttempt({ status: "pending" }), baseNow)).toEqual(
      { type: "ignore" },
    );
    expect(
      decideRecovery(makeAttempt({ status: "recommended" }), baseNow),
    ).toEqual({ type: "ignore" });
  });

  it("permite retentativa até 1ms antes de 24h preservando restoring e expira exatamente em 24h", () => {
    const failed = makeAttempt({ status: "error", restoring: true });
    expect(decideRecovery(failed, baseNow + oneDayMs - 1)).toEqual({
      type: "retry",
      session: failed.session,
      restoring: true,
    });
    expect(decideRecovery(failed, baseNow + oneDayMs)).toEqual({
      type: "expire",
      session: failed.session,
    });
  });
});

describe("decideClear e decideUndoClear", () => {
  it("habilita desfazer apenas para recomendação ou sessão com seleção salva", () => {
    expect(decideClear(null)).toEqual({ phase: "idle" });

    const unavailable = makeAttempt({ status: "unavailable" });
    expect(decideClear(unavailable)).toEqual({
      phase: "idle",
      undoSession: undefined,
      forgetSession: unavailable.session,
    });

    const recommended = makeAttempt({ status: "recommended" });
    expect(decideClear(recommended)).toEqual({
      phase: "cleared",
      undoSession: recommended.session,
      forgetSession: recommended.session,
    });

    const withSelection = makeAttempt({
      status: "unavailable",
      session: makeSession({ selection: savedSelection }),
    });
    expect(decideClear(withSelection)).toEqual({
      phase: "cleared",
      undoSession: withSelection.session,
      forgetSession: withSelection.session,
    });
  });

  it("desfaz limpeza atualizando entryKey ou expira no limite de 24h", () => {
    expect(decideUndoClear(undefined, "entry-novo", baseNow)).toEqual({
      type: "ignore",
    });

    const session = makeSession();
    expect(
      decideUndoClear(session, "entry-novo", baseNow + oneDayMs - 1),
    ).toEqual({
      type: "restore",
      session: { ...session, entryKey: "entry-novo" },
    });
    expect(decideUndoClear(session, "entry-novo", baseNow + oneDayMs)).toEqual({
      type: "expire",
      session: { ...session, entryKey: "entry-novo" },
    });
  });
});

describe("decideNavigation", () => {
  it("ignora carga inicial quando já há tentativa ativa ou quando a entrada é vazia", () => {
    expect(shouldReadEntry("initial", makeAttempt())).toBe(false);
    expect(shouldReadEntry("initial", null)).toBe(true);
    expect(decideNavigation("initial", { answers: baseRequest }, null)).toEqual(
      { type: "ignore" },
    );
  });

  it("ignora push da própria entrada e restauração duplicada em andamento", () => {
    const session = makeSession({ entryKey: "same-key" });
    expect(
      decideNavigation(
        "push",
        { answers: baseRequest, session },
        makeAttempt({ session }),
      ),
    ).toEqual({ type: "ignore" });

    expect(
      decideNavigation(
        "navigate",
        { answers: baseRequest, session },
        makeAttempt({ session, restoring: true, status: "pending" }),
      ),
    ).toEqual({ type: "ignore" });
  });

  it("decide restaurar sessão válida ou redefinir para idle/expired", () => {
    const session = makeSession();
    expect(
      decideNavigation("navigate", { answers: baseRequest, session }, null),
    ).toEqual({
      type: "restore",
      answers: baseRequest,
      session,
    });
    expect(
      decideNavigation(
        "initial",
        { answers: baseRequest, expired: true },
        null,
      ),
    ).toEqual({
      type: "reset",
      phase: "expired",
      answers: baseRequest,
    });
    expect(
      decideNavigation("navigate", { answers: { game: "valorant" } }, null),
    ).toEqual({
      type: "reset",
      phase: "idle",
      answers: { game: "valorant" },
    });
  });
});

describe("decideReconfirmation, decideSaveSelection e decideSavePosition", () => {
  it("aceita apenas reconferências da tentativa e execução atuais", () => {
    const current = makeAttempt({ runId: 3 });
    expect(
      decideReconfirmation(current, current.session.submission.attemptId, 3),
    ).toEqual({ type: "apply", runId: 3 });
    expect(
      decideReconfirmation(current, current.session.submission.attemptId),
    ).toEqual({ type: "apply", runId: 3 });
    expect(
      decideReconfirmation(current, current.session.submission.attemptId, 2),
    ).toEqual({ type: "ignore" });
    expect(decideReconfirmation(current, "outro-id", 3)).toEqual({
      type: "ignore",
    });
    expect(decideReconfirmation(null, "qualquer")).toEqual({ type: "ignore" });
  });

  it("salva seleção apenas para a execução atual e mescla foco ao salvar posição fora de pending", () => {
    const settled = makeAttempt({
      runId: 2,
      session: makeSession({ position: { x: 0, y: 50, focus: "ofertas" } }),
    });
    expect(decideSaveSelection(settled, 1, savedSelection)).toEqual({
      type: "ignore",
    });
    expect(decideSaveSelection(settled, 2, savedSelection)).toEqual({
      type: "save",
      runId: 2,
      session: { ...settled.session, selection: savedSelection },
    });

    expect(
      decideSavePosition(makeAttempt({ status: "pending" }), { x: 0, y: 10 }),
    ).toEqual({ type: "ignore" });
    expect(decideSavePosition(settled, { x: 0, y: 180 })).toEqual({
      type: "save",
      runId: 2,
      session: {
        ...settled.session,
        position: { x: 0, y: 180, focus: "ofertas" },
      },
    });
    expect(
      decideSavePosition(settled, { x: 0, y: 220, focus: "resumo" }),
    ).toEqual({
      type: "save",
      runId: 2,
      session: {
        ...settled.session,
        position: { x: 0, y: 220, focus: "resumo" },
      },
    });
  });
});

it("alternar preserva prazo e escolhas, ignora a resposta anterior e respeita o vencimento", () => {
  const session = makeSession({ selection: savedSelection });
  const active = makeAttempt({ session });
  expect(decideDisplay(active, 1, "desktop", baseNow + oneDayMs - 1)).toEqual({
    type: "save",
    session: { ...session, displayed: "desktop" },
  });
  expect(decideDisplay(active, 1, "parts", baseNow + oneDayMs)).toEqual({
    type: "expire",
    session,
  });
  expect(decideDisplay(active, 0, "desktop", baseNow)).toEqual({
    type: "ignore",
  });
});
