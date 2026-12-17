import { Check, Gauge, Image as ImageIcon } from "lucide-react";
import { useId, useState } from "react";
import { GameScenery } from "@/components/games/game-scenery";
import { gameLabels, priorityLabels } from "@/features/catalog/profile-labels";
import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";

export const games = {
  cs2: { label: gameLabels.cs2, accessibleName: "CS2 — Counter-Strike 2" },
  valorant: { label: gameLabels.valorant, accessibleName: "Valorant" },
};

const gameSizes =
  "(min-width: 1280px) 234px, (min-width: 1024px) calc(20.83vw - 32px), (min-width: 768px) 344px, (min-width: 640px) calc(50vw - 39px), calc(50vw - 23px)";

export const priorities = {
  fluidez: {
    label: priorityLabels.fluidez,
    icon: Gauge,
    description:
      "Priorizar movimentos mais suaves e respostas rápidas durante as partidas.",
  },
  qualidade: {
    label: priorityLabels.qualidade,
    icon: ImageIcon,
    description:
      "Priorizar detalhes visuais e efeitos gráficos, mesmo com menos quadros por segundo.",
  },
};

export function useGuidedDraft(initial: GuidedAnswers = {}) {
  const [{ game, budgetCents, priority }, setAnswers] = useState(initial);
  const [version, setVersion] = useState(0);
  const [invalid, setInvalid] = useState<keyof GuidedAnswers>();
  const [gameVisited, setGameVisited] = useState(false);
  const [priorityVisited, setPriorityVisited] = useState(false);

  function change(patch: GuidedAnswers) {
    if (invalid === "budgetCents" && "budgetCents" in patch)
      setInvalid(undefined);
    setAnswers((current) => ({ ...current, ...patch }));
  }

  return {
    answers: { game, budgetCents, priority },
    version,
    setInvalid,
    change,
    restore(answers: GuidedAnswers) {
      setAnswers(answers);
      setInvalid(undefined);
      setGameVisited(false);
      setPriorityVisited(false);
      setVersion((current) => current + 1);
    },
    visitGame: () => setGameVisited(true),
    visitPriority: () => setPriorityVisited(true),
    showGameError: (gameVisited || invalid === "game") && !game,
    showPriorityError: (priorityVisited || invalid === "priority") && !priority,
    showBudgetError: invalid === "budgetCents",
  };
}

function radioProps<T extends string>(value: T, index: number, selected?: T) {
  const checked = value === selected;
  const tabStop = selected === undefined ? index === 0 : checked;
  return { type: "radio", value, checked, tabIndex: tabStop ? 0 : -1 } as const;
}

type GroupProps = { draft: ReturnType<typeof useGuidedDraft> };

export function GameGroup({ draft }: GroupProps) {
  const id = useId();
  const invalid = draft.showGameError || undefined;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3">
        <h2 className="text-title-md">1. Qual é o seu jogo principal?</h2>
      </legend>
      <div className="flex flex-wrap gap-3">
        {gameSchema.options.map((option, index) => (
          <label
            key={option}
            data-invalid={invalid}
            className="group relative block min-w-0 grow basis-30 cursor-pointer scroll-mt-28 rounded-md border border-outline-control bg-surface-container-low inset-shadow-specular hover:border-on-surface has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-info data-invalid:border-error-text motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
          >
            <input
              {...radioProps(option, index, draft.answers.game)}
              name="jogo"
              onChange={() => draft.change({ game: option })}
              onBlur={draft.visitGame}
              aria-describedby={invalid ? id : undefined}
              aria-label={games[option].accessibleName}
              className="sr-only scroll-mt-28"
            />
            <span className="block overflow-hidden rounded-md">
              <GameScenery
                game={option}
                sizes={gameSizes}
                selected={draft.answers.game === option}
                loading={option === "cs2" ? "eager" : "lazy"}
              />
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
      {invalid && (
        <p id={id} className="mt-2 -mb-6 text-body-sm text-error-text">
          Escolha o jogo principal.
        </p>
      )}
    </fieldset>
  );
}

export function PriorityGroup({ draft }: GroupProps) {
  const id = useId();
  const { priority } = draft.answers;
  const invalid = draft.showPriorityError || undefined;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3">
        <h2 className="text-title-md">3. O que você prefere em 1080p?</h2>
      </legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-outline-control bg-surface-container-low p-1 inset-shadow-specular">
        {prioritySchema.options.map((option, index) => {
          const { label, icon: Icon } = priorities[option];
          const description = `${id}-${option}`;
          return (
            <label
              key={option}
              data-invalid={invalid}
              className="relative flex min-h-12 min-w-0 cursor-pointer scroll-mt-28 flex-wrap items-center justify-center gap-gutter-xs rounded-control border border-transparent px-2 py-2.5 text-center text-label-md text-on-surface-variant hover:bg-surface-container has-checked:border-primary has-checked:bg-secondary has-checked:text-on-secondary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-info data-invalid:border-error-text sm:gap-gutter-sm"
            >
              <input
                {...radioProps(option, index, priority)}
                name="prioridade"
                onChange={() => draft.change({ priority: option })}
                onBlur={draft.visitPriority}
                aria-describedby={
                  invalid ? `${id} ${description}` : description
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
          <p key={option} id={`${id}-${option}`}>
            {priorities[option].description}
          </p>
        ))}
      </div>
      <details className="mt-2">
        <summary className="w-fit cursor-pointer rounded-control py-3 text-label-lg text-info hover:underline">
          Está em dúvida?
        </summary>
        <p className="text-body-sm text-on-surface-variant">
          Escolha Fluidez se prefere partidas competitivas e movimentos suaves.
          Escolha Qualidade de imagem se valoriza sombras, efeitos e detalhes do
          cenário.
        </p>
      </details>
      {invalid && (
        <p id={id} className="mt-2 -mb-6 text-body-sm text-error-text">
          Escolha sua prioridade em 1080p.
        </p>
      )}
    </fieldset>
  );
}
