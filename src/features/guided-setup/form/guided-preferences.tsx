"use client";
import {
  BookOpen,
  BriefcaseBusiness,
  Check,
  Cpu,
  Gamepad2,
  Gauge,
  Image as ImageIcon,
  Layers,
  Monitor,
  Scale,
} from "lucide-react";
import { useId } from "react";
import { GameScenery } from "@/components/games/game-scenery";
import {
  gameLabels,
  guidedPriorities,
} from "@/features/catalog/profile-labels";
import { gameSchema } from "@/features/catalog/schemas";
import { workloadLabels } from "../profile-labels";
import { ChoiceGroup, radioProps } from "./choice-group";
import type { useGuidedDraft } from "./use-guided-draft";
const games = {
  cs2: {
    label: gameLabels.cs2,
    accessibleName: `${gameLabels.cs2} — Counter-Strike 2`,
  },
  valorant: { label: gameLabels.valorant, accessibleName: gameLabels.valorant },
};
const gameSizes =
  "(min-width: 1280px) 234px, (min-width: 1024px) calc(20.83vw - 32px), (min-width: 768px) 344px, (min-width: 640px) calc(50vw - 39px), calc(50vw - 23px)";
const priorities = {
  fluidez: {
    label: guidedPriorities.fluidez,
    icon: Gauge,
    description:
      "Priorizar movimentos mais suaves e respostas rápidas durante as partidas.",
  },
  qualidade: {
    label: guidedPriorities.qualidade,
    icon: ImageIcon,
    description:
      "Priorizar detalhes visuais e efeitos gráficos, mesmo com menos quadros por segundo.",
  },
};
type GroupProps = { draft: ReturnType<typeof useGuidedDraft> };
const purposes = {
  gaming: { label: "Jogar", icon: Gamepad2 },
  "study-work": { label: "Estudar e trabalhar", icon: BriefcaseBusiness },
};
const workloads = {
  cotidiano: {
    label: workloadLabels.cotidiano,
    icon: BookOpen,
    description: "Aulas, documentos, navegação e e-mail.",
  },
  multitarefa: {
    label: workloadLabels.multitarefa,
    icon: Layers,
    description: "Reuniões, planilhas e vários aplicativos ao mesmo tempo.",
  },
};

const purchaseOptions = {
  desktop: { label: "PC montado", icon: Monitor },
  parts: { label: "Peças separadas", icon: Cpu },
  compare: { label: "Comparar", icon: Scale },
};
export function PurposeGroup({ draft }: GroupProps) {
  return (
    <ChoiceGroup
      title="Para que você vai usar o PC?"
      name="finalidade"
      options={purposes}
      selected={draft.answers.purpose}
      onChoose={(purpose) => draft.change({ purpose })}
      error={
        draft.invalid === "purpose" ? "Escolha a finalidade do PC." : undefined
      }
    />
  );
}
export function WorkloadGroup({ draft }: GroupProps) {
  return (
    <ChoiceGroup
      title="1. Como você usa o PC?"
      name="uso"
      options={workloads}
      selected={draft.answers.workload}
      onChoose={(workload) => draft.change({ workload })}
      error={
        draft.invalid === "workload" ? "Escolha como você usa o PC." : undefined
      }
    />
  );
}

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
  return (
    <ChoiceGroup
      title="3. O que você prefere em 1080p?"
      name="prioridade"
      options={priorities}
      selected={draft.answers.priority}
      onChoose={(priority) => draft.change({ priority })}
      onBlur={draft.visitPriority}
      error={
        draft.showPriorityError ? "Escolha sua prioridade em 1080p." : undefined
      }
    >
      <details className="mt-2">
        <summary className="w-fit cursor-pointer rounded-control py-3 text-label-lg text-info hover:underline">
          Está em dúvida?
        </summary>
        <p className="text-body-sm text-on-surface-variant">
          Escolha Mais FPS se prefere partidas competitivas e movimentos suaves.
          Escolha Melhor imagem se valoriza sombras, efeitos e detalhes do
          cenário.
        </p>
      </details>
    </ChoiceGroup>
  );
}

export function PurchaseGroup({ draft }: GroupProps) {
  return (
    <ChoiceGroup
      name="modalidade"
      title="Como prefere comprar?"
      options={purchaseOptions}
      selected={draft.answers.preference ?? "compare"}
      onChoose={(preference) =>
        draft.change({ preference, readyOnly: undefined })
      }
    >
      {draft.answers.preference === "desktop" && (
        <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={Boolean(draft.answers.readyOnly)}
            onChange={(event) =>
              draft.change({ readyOnly: event.target.checked })
            }
          />
          Exigir PC pronto para usar
        </label>
      )}
    </ChoiceGroup>
  );
}
