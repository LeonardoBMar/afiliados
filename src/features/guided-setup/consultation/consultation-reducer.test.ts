import { describe, expect, it } from "vitest";
import type { GuidedSession } from "../session/guided-session";
import {
  activeAttempt,
  consultationReducer,
  visibleOutcome,
  type AttemptRecord,
  type ConsultationState,
  type Outcome,
} from "./consultation-reducer";

const baseRequest = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
  budgetCents: 450000,
} as const;

function makeAttempt(
  runId: number,
  overrides: Partial<GuidedSession> = {},
): AttemptRecord {
  return {
    runId,
    restoring: false,
    session: {
      entryKey: `entry-${runId}`,
      submission: {
        attemptId: `00000000-0000-4000-8000-${String(runId).padStart(12, "0")}`,
        request: baseRequest,
      },
      startedAt: 1_797_200_000_000,
      ...overrides,
    },
  };
}

function makeOutcome(
  attempt: AttemptRecord,
  result: Outcome["result"] = { status: "unavailable" },
): Outcome {
  return {
    runId: attempt.runId,
    attemptId: attempt.session.submission.attemptId,
    request: attempt.session.submission.request,
    result,
    shouldFocus: true,
  };
}

describe("consultationReducer", () => {
  it("transita de idle para pending, waiting e settled expondo activeAttempt e visibleOutcome", () => {
    const initial: ConsultationState = { phase: "idle" };
    expect(activeAttempt(initial)).toBeNull();
    expect(visibleOutcome(initial)).toBeUndefined();

    const attempt = makeAttempt(1, {
      demo: { scope: "scope-1", scenario: "available" },
    });
    const pending = consultationReducer(initial, { type: "started", attempt });
    expect(pending.metricsScope).toBe("scope-1");
    expect(activeAttempt(pending)).toEqual({ ...attempt, status: "pending" });
    expect(visibleOutcome(pending)).toBeUndefined();

    const waiting = consultationReducer(pending, {
      type: "waiting",
      runId: 1,
      wait: "slow",
    });
    expect(waiting.phase === "pending" ? waiting.wait : undefined).toBe("slow");

    // Eventos de outra execução são ignorados.
    expect(
      consultationReducer(waiting, {
        type: "waiting",
        runId: 99,
        wait: "skeleton",
      }),
    ).toBe(waiting);
    expect(
      consultationReducer(waiting, {
        type: "finished",
        outcome: makeOutcome(makeAttempt(99)),
      }),
    ).toBe(waiting);

    const outcome = makeOutcome(attempt, {
      status: "over-budget",
      minimumCents: 500000,
      missingCents: 50000,
    });
    const settled = consultationReducer(waiting, { type: "finished", outcome });
    expect(activeAttempt(settled)).toEqual({
      ...attempt,
      status: "over-budget",
    });
    expect(visibleOutcome(settled)).toEqual(outcome);
  });

  it("preserva o painel anterior durante substituições e restaura o snapshot ao interromper", () => {
    const first = makeAttempt(1);
    const firstOutcome = makeOutcome(first);
    const settled = consultationReducer(
      consultationReducer(
        { phase: "idle" },
        { type: "started", attempt: first },
      ),
      { type: "finished", outcome: firstOutcome },
    );

    const second = makeAttempt(2);
    const updating = consultationReducer(settled, {
      type: "started",
      attempt: second,
    });
    expect(activeAttempt(updating)).toEqual({ ...second, status: "pending" });
    expect(visibleOutcome(updating)).toEqual(firstOutcome);

    // Substituir por uma terceira execução preserva o mesmo painel anterior.
    const third = makeAttempt(3);
    const replacing = consultationReducer(updating, {
      type: "started",
      attempt: third,
    });
    expect(activeAttempt(replacing)).toEqual({ ...third, status: "pending" });
    expect(visibleOutcome(replacing)).toEqual(firstOutcome);

    // Interromper a terceira execução devolve o estado para a tentativa concluída anterior.
    const rolledBack = consultationReducer(replacing, {
      type: "interrupted",
      runId: 3,
    });
    expect(rolledBack.phase).toBe("settled");
    expect(activeAttempt(rolledBack)).toEqual({
      ...first,
      status: "unavailable",
    });
    expect(visibleOutcome(rolledBack)).toEqual(firstOutcome);

    // Interromper sem painel anterior retorna para idle.
    const firstPending = consultationReducer(
      { phase: "idle", metricsScope: "s" },
      { type: "started", attempt: first },
    );
    expect(
      consultationReducer(firstPending, { type: "interrupted", runId: 1 }),
    ).toEqual({ phase: "idle", metricsScope: "s" });
  });

  it("atualiza a sessão apenas para a execução correspondente e rejeita reset/stale", () => {
    const attempt = makeAttempt(1);
    const settled = consultationReducer(
      consultationReducer({ phase: "idle" }, { type: "started", attempt }),
      { type: "finished", outcome: makeOutcome(attempt) },
    );
    const updatedSession: GuidedSession = {
      ...attempt.session,
      position: { x: 0, y: 120, focus: "resumo" },
    };

    expect(
      consultationReducer(settled, {
        type: "session-updated",
        runId: 2,
        session: updatedSession,
      }),
    ).toBe(settled);

    const updated = consultationReducer(settled, {
      type: "session-updated",
      runId: 1,
      session: updatedSession,
    });
    expect(activeAttempt(updated)?.session).toEqual(updatedSession);
    expect(visibleOutcome(updated)).toBe(visibleOutcome(settled));

    const reset = consultationReducer(updated, {
      type: "reset",
      phase: "cleared",
    });
    expect(reset).toEqual({ phase: "cleared", metricsScope: undefined });
    expect(activeAttempt(reset)).toBeNull();
  });
});
