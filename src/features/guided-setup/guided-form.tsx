"use client";

import { Check, Gauge, Image as ImageIcon } from "lucide-react";
import {
  startTransition,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import {
  gameSchema,
  guidedRequestSchema,
  prioritySchema,
  profileKey,
  type GuidedRequest,
} from "@/features/catalog/schemas";
import { GameScenery } from "@/features/showcase/game-scenery";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";
import { BudgetEditor, type BudgetEditorHandle } from "./budget-editor";
import { GuidedResult } from "./guided-result";
import {
  guidedConsultationResultSchema,
  type GuidedConsultationAction,
  type GuidedConsultationResult,
  type GuidedSubmission,
} from "./schemas";

const games = {
  cs2: { label: "CS2", accessibleName: "CS2 — Counter-Strike 2" },
  valorant: { label: "Valorant", accessibleName: "Valorant" },
} satisfies Record<
  (typeof gameSchema.options)[number],
  { label: string; accessibleName: string }
>;
const gameSizes =
  "(min-width: 1280px) 234px, (min-width: 1024px) calc(20.83vw - 32px), (min-width: 768px) 344px, (min-width: 640px) calc(50vw - 39px), calc(50vw - 23px)";

const priorities = {
  fluidez: {
    label: "Fluidez",
    icon: Gauge,
    description:
      "Priorizar movimentos mais suaves e respostas rápidas durante as partidas.",
  },
  qualidade: {
    label: "Qualidade de imagem",
    icon: ImageIcon,
    description:
      "Priorizar detalhes visuais e efeitos gráficos, mesmo com menos quadros por segundo.",
  },
} satisfies Record<
  GuidedRequest["priority"],
  {
    label: string;
    icon: typeof Gauge;
    description: string;
  }
>;

const confirmationLabels = {
  pending: "Procurando configuração…",
  recommended: "Configuração atualizada",
  "over-budget": "Consulta concluída",
  unavailable: "Consulta concluída",
  error: "Tentar novamente",
} satisfies Record<"pending" | GuidedConsultationResult["status"], string>;

const fields = {
  game: "jogo",
  budgetCents: "orcamento",
  priority: "prioridade",
} as const;

function sameAnswers(confirmed: GuidedRequest | null, answers: GuidedAnswers) {
  return (
    confirmed !== null &&
    confirmed.game === answers.game &&
    confirmed.budgetCents === answers.budgetCents &&
    confirmed.priority === answers.priority
  );
}

export function GuidedForm({
  initialAnswers,
  consultAction,
  children,
}: {
  initialAnswers?: GuidedAnswers;
  consultAction: GuidedConsultationAction;
  children?: ReactNode;
}) {
  const gameErrorId = useId();
  const priorityErrorId = useId();
  const priorityDescriptionId = useId();
  const [game, setGame] = useState(initialAnswers?.game);
  const [budgetCents, setBudgetCents] = useState(initialAnswers?.budgetCents);
  const [priority, setPriority] = useState(initialAnswers?.priority);
  const [invalidField, setInvalidField] = useState<keyof typeof fields>();
  const [confirmed, setConfirmed] = useState<GuidedRequest | null>(null);
  const [outcome, setOutcome] = useState<{
    result: GuidedConsultationResult;
    focusHeading: boolean;
  }>();
  const result = outcome?.result;
  const attempt = useRef<{
    submission: GuidedSubmission;
    focusHeading: boolean;
    status: "pending" | GuidedConsultationResult["status"];
  }>(null);
  const form = useRef<HTMLFormElement>(null);
  const budgetEditor = useRef<BudgetEditorHandle>(null);

  const [gameVisited, setGameVisited] = useState(false);
  const [priorityVisited, setPriorityVisited] = useState(false);
  const showGameError = (gameVisited || invalidField === "game") && !game;
  const showPriorityError =
    (priorityVisited || invalidField === "priority") && !priority;
  const stillConfirmed = sameAnswers(confirmed, {
    game,
    budgetCents,
    priority,
  });

  function preserveEditingFocus() {
    if (attempt.current) attempt.current.focusHeading = false;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = guidedRequestSchema.safeParse({
      game,
      budgetCents,
      priority,
      resolution: "1080p",
    });
    if (!parsed.success) {
      const errors = z.flattenError(parsed.error).fieldErrors;
      const field = (Object.keys(fields) as Array<keyof typeof fields>).find(
        (key) => errors[key],
      );
      if (!field) return;

      const control = event.currentTarget.querySelector<HTMLInputElement>(
        `input[name="${fields[field]}"]`,
      );
      flushSync(() => setInvalidField(field));
      control?.focus({ preventScroll: true });
      control?.closest("label")?.scrollIntoView?.({ block: "nearest" });
      return;
    }

    const previous = attempt.current;
    const same =
      previous && sameAnswers(previous.submission.request, parsed.data);
    if (same && previous.status !== "error") return;

    const submission =
      same && previous.status === "error"
        ? previous.submission
        : { attemptId: crypto.randomUUID(), request: parsed.data };
    runConsultation(submission);
  }

  function runConsultation(submission: GuidedSubmission) {
    const current: NonNullable<typeof attempt.current> = {
      submission,
      status: "pending",
      focusHeading: true,
    };
    attempt.current = current;

    setInvalidField(undefined);
    setConfirmed(submission.request);
    setOutcome(undefined);
    startTransition(async () => {
      let response: GuidedConsultationResult;
      try {
        response = guidedConsultationResultSchema.parse(
          await consultAction(submission),
        );
        if (
          response.status === "recommended" &&
          (response.configuration.totalCents > submission.request.budgetCents ||
            profileKey(response.configuration.evidence) !==
              profileKey(submission.request))
        )
          response = { status: "error" };
        if (
          response.status === "over-budget" &&
          response.minimumCents - submission.request.budgetCents !==
            response.missingCents
        )
          response = { status: "error" };
      } catch {
        response = { status: "error" };
      }
      if (attempt.current !== current) return;
      current.status = response.status;
      setOutcome({ result: response, focusHeading: current.focusHeading });
    });
  }

  const pending = confirmed !== null && result === undefined;
  const submitLabel = stillConfirmed
    ? confirmationLabels[result?.status ?? "pending"]
    : confirmed
      ? "Atualizar recomendação"
      : "Encontrar meu PC";

  const preferences = (
    <section aria-label="Suas preferências" className="min-w-0 lg:col-span-5">
      <form
        ref={form}
        onSubmit={handleSubmit}
        onFocus={(event) => {
          if (event.relatedTarget) preserveEditingFocus();
        }}
        onChange={preserveEditingFocus}
        className="grid min-w-0 gap-gutter-xl"
        noValidate
      >
        <fieldset className="min-w-0">
          <legend className="mb-3">
            <h2 className="text-title-md">1. Qual é o seu jogo principal?</h2>
          </legend>
          <div className="flex flex-wrap gap-3">
            {gameSchema.options.map((option) => (
              <label
                key={option}
                data-invalid={showGameError || undefined}
                className="group relative block min-w-0 grow basis-30 cursor-pointer scroll-mt-28 rounded-md border border-outline-control bg-surface-container-low inset-shadow-specular hover:border-on-surface has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-info data-invalid:border-error-text motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
              >
                <input
                  type="radio"
                  name="jogo"
                  checked={game === option}
                  tabIndex={(game ?? gameSchema.options[0]) === option ? 0 : -1}
                  onChange={() => setGame(option)}
                  onBlur={() => setGameVisited(true)}
                  aria-describedby={showGameError ? gameErrorId : undefined}
                  value={option}
                  aria-label={games[option].accessibleName}
                  className="sr-only scroll-mt-28"
                />
                <span className="block overflow-hidden rounded-md group-has-checked:[&_img]:opacity-100">
                  <GameScenery game={option} sizes={gameSizes} />
                </span>
                <span className="flex flex-wrap items-center justify-between gap-x-2 px-3 py-2.5 text-label-lg">
                  {games[option].label}
                  <span
                    aria-hidden="true"
                    className="invisible grid size-5 shrink-0 place-items-center rounded-full border border-success text-success group-has-checked:visible"
                  >
                    <Check size={14} />
                  </span>
                </span>
              </label>
            ))}
          </div>
          {showGameError && (
            <p
              id={gameErrorId}
              className="mt-2 -mb-6 text-body-sm text-error-text"
            >
              Escolha o jogo principal.
            </p>
          )}
        </fieldset>
        <Card className="gap-gutter-md max-sm:p-gutter-md">
          <CardHeader>
            <h2 className="text-title-md">2. Qual é seu orçamento máximo?</h2>
          </CardHeader>
          <CardBody>
            <BudgetEditor
              ref={budgetEditor}
              defaultCents={initialAnswers?.budgetCents}
              onBudgetChange={(cents) => {
                preserveEditingFocus();
                if (invalidField === "budgetCents") setInvalidField(undefined);
                setBudgetCents(cents);
              }}
              showError={invalidField === "budgetCents"}
            />
          </CardBody>
        </Card>
        <fieldset className="min-w-0">
          <legend className="mb-3">
            <h2 className="text-title-md">3. O que você prefere em 1080p?</h2>
          </legend>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-outline-control bg-surface-container-low p-1 inset-shadow-specular">
            {prioritySchema.options.map((option) => {
              const { label, icon: Icon } = priorities[option];
              const descriptionId = `${priorityDescriptionId}-${option}`;
              return (
                <label
                  key={option}
                  data-invalid={showPriorityError || undefined}
                  className="relative flex min-h-12 min-w-0 cursor-pointer scroll-mt-28 flex-wrap items-center justify-center gap-gutter-xs rounded-control border border-transparent px-2 py-2.5 text-center text-label-md text-on-surface-variant hover:bg-surface-container has-checked:border-primary has-checked:bg-secondary has-checked:text-on-secondary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-info data-invalid:border-error-text sm:gap-gutter-sm"
                >
                  <input
                    type="radio"
                    name="prioridade"
                    value={option}
                    checked={priority === option}
                    tabIndex={
                      (priority ?? prioritySchema.options[0]) === option
                        ? 0
                        : -1
                    }
                    onChange={() => setPriority(option)}
                    onBlur={() => setPriorityVisited(true)}
                    aria-describedby={
                      showPriorityError
                        ? `${priorityErrorId} ${descriptionId}`
                        : descriptionId
                    }
                    className="sr-only"
                  />
                  <Icon size={16} aria-hidden="true" className="shrink-0" />
                  {label}
                  {priority === option && (
                    <Check
                      size={14}
                      aria-hidden="true"
                      className="shrink-0 text-success"
                    />
                  )}
                </label>
              );
            })}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-body-sm text-on-surface-variant">
            {prioritySchema.options.map((option) => (
              <p key={option} id={`${priorityDescriptionId}-${option}`}>
                {priorities[option].description}
              </p>
            ))}
          </div>
          <details className="mt-2">
            <summary className="w-fit cursor-pointer rounded-control py-3 text-label-lg text-info hover:underline">
              Está em dúvida?
            </summary>
            <p className="text-body-sm text-on-surface-variant">
              Escolha Fluidez se prefere partidas competitivas e movimentos
              suaves. Escolha Qualidade de imagem se valoriza sombras, efeitos e
              detalhes do cenário.
            </p>
          </details>
          {showPriorityError && (
            <p
              id={priorityErrorId}
              className="mt-2 -mb-6 text-body-sm text-error-text"
            >
              Escolha sua prioridade em 1080p.
            </p>
          )}
        </fieldset>
        <div className="grid gap-gutter-sm">
          <Button
            type="submit"
            size="lg"
            aria-disabled={
              (stillConfirmed && result?.status !== "error") || undefined
            }
          >
            {submitLabel}
          </Button>
          <p role="status" className="sr-only">
            {pending && "Procurando uma configuração para suas escolhas."}
          </p>
          <p className="text-body-sm text-success empty:sr-only">
            {stillConfirmed && "Respostas confirmadas."}
          </p>
        </div>
      </form>
    </section>
  );

  return (
    <>
      {preferences}
      {outcome && confirmed ? (
        <GuidedResult
          result={outcome.result}
          budgetCents={confirmed.budgetCents}
          shouldFocus={outcome.focusHeading}
          onReconsult={() => {
            const previous = attempt.current;
            if (
              previous?.status !== "over-budget" &&
              previous?.status !== "unavailable"
            )
              return;
            runConsultation({
              attemptId: crypto.randomUUID(),
              request: previous.submission.request,
            });
          }}
          profile={`${games[confirmed.game].label} · ${priorities[confirmed.priority].label} · ${confirmed.resolution}`}
          onEditBudget={(suggestedCents) =>
            budgetEditor.current?.edit(suggestedCents)
          }
          onEdit={() => {
            const control = form.current?.querySelector<HTMLInputElement>(
              'input[name="jogo"]:checked',
            );
            control?.focus({ preventScroll: true });
            control?.closest("label")?.scrollIntoView?.({ block: "nearest" });
          }}
        />
      ) : (
        children
      )}
    </>
  );
}
