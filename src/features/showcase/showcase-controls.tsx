"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GameScenery } from "@/components/games/game-scenery";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { gameLabels, priorityLabels } from "@/features/catalog/profile-labels";
import { gameSchema, prioritySchema } from "@/features/catalog/schemas";
import { brlBudgetShortcuts } from "@/lib/brl-budget";
import { focusWithinViewport } from "@/lib/focus";
import { useHydrated } from "@/lib/use-hydrated";
import { CustomBudget } from "./custom-budget";
import {
  defaultShowcaseFilters,
  guidedReviewHref,
  readShowcaseFilters,
  writeShowcaseFilters,
} from "./filters";
import { ShowcaseResultPanel } from "./showcase-result-panel";
import type { ShowcaseFilters } from "./schemas";
import type { InitialShowcase } from "./showcase-result-panel";
import type { RefObject } from "react";
const quickBudgets = [
  { value: undefined, label: "Qualquer orçamento" },
  ...brlBudgetShortcuts.map(({ cents, shortLabel }) => ({
    value: cents,
    label: `Até ${shortLabel}`,
  })),
];
type FilterControls = ReturnType<typeof useShowcaseFilters>;
type GamePickerProps = {
  filters: ShowcaseFilters;
  onApply: FilterControls["applyFilters"];
  otherGame: RefObject<HTMLButtonElement | null>;
};
type ShowcaseControlsProps = {
  initialKey: string;
  initialResult: InitialShowcase;
  initialScenario: string | null;
  simulation: boolean;
  guidedAvailable: boolean;
};
export function ShowcaseControls({
  initialKey,
  initialResult,
  initialScenario,
  simulation,
  guidedAvailable,
}: ShowcaseControlsProps) {
  const params = useSearchParams();
  const controls = useShowcaseFilters(params);
  const { filters, openBudget, applyFilters } = controls;
  const selectionKey = writeShowcaseFilters(filters).toString();
  const scenario = simulation ? params.get("vitrineCenario") : null;
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const otherGame = useRef<HTMLButtonElement>(null);

  const useInitial =
    !simulation ||
    (selectionKey === initialKey && scenario === initialScenario);

  function focusResults() {
    focusWithinViewport(resultHeading.current);
  }

  return (
    <>
      <GamePicker
        filters={filters}
        onApply={applyFilters}
        otherGame={otherGame}
      />
      <FilterPanel controls={controls} guidedAvailable={guidedAvailable} />
      <div className="grid gap-gutter-md">
        <h2
          ref={resultHeading}
          tabIndex={-1}
          className="scroll-mt-28 text-headline-lg-mobile md:text-headline-lg"
        >
          Configurações para {gameLabels[filters.game]} em 1080p
        </h2>
        {simulation && (
          <p className="text-body-sm text-on-surface-variant">
            Dados de demonstração
          </p>
        )}
        <ShowcaseResultPanel
          key={JSON.stringify([selectionKey, scenario])}
          selectionKey={selectionKey}
          initialResult={useInitial ? initialResult : undefined}
          scenario={scenario}
          simulation={simulation}
          onRetry={focusResults}
          onChangeBudget={openBudget}
          onViewGames={() => otherGame.current?.focus()}
        />
      </div>
    </>
  );
}
function GamePicker({ filters, onApply, otherGame }: GamePickerProps) {
  const hydrated = useHydrated();
  return (
    <div
      role="group"
      aria-labelledby="vitrine-titulo"
      className="grid gap-gutter-lg sm:grid-cols-2"
    >
      {gameSchema.options.map((game) => {
        const selected = filters.game === game;
        return (
          <button
            key={game}
            disabled={!hydrated}
            ref={selected ? undefined : otherGame}
            type="button"
            className="group overflow-hidden rounded-lg border border-outline-control bg-surface-container-low text-left text-label-lg text-on-surface enabled:hover:border-on-surface disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled enabled:aria-pressed:border-primary motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
            aria-pressed={selected}
            onClick={() => onApply({ game })}
          >
            <GameScenery
              game={game}
              selected={selected}
              loading={game === "cs2" ? "eager" : "lazy"}
            />
            <span className="flex min-h-14 items-center justify-between gap-gutter-sm px-gutter-md text-title-md">
              {gameLabels[game]}
              <span className="grid size-6 place-items-center rounded-full border border-outline-control group-aria-pressed:border-primary group-aria-pressed:bg-primary group-aria-pressed:text-on-primary">
                {selected && <Check size={16} aria-hidden="true" />}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
function BudgetFilters({ controls }: { controls: FilterControls }) {
  const { filters, editingBudget, openBudget, closeBudget, applyFilters } =
    controls;
  return (
    <div
      role="group"
      aria-labelledby="vitrine-orcamento"
      className="grid min-w-0 flex-1 gap-gutter-sm"
    >
      <h3 id="vitrine-orcamento" className="text-label-lg">
        Orçamento
      </h3>
      <div className="flex flex-wrap gap-gutter-sm">
        {quickBudgets.map(({ value, label }) => (
          <Button
            size="sm"
            key={label}
            tone={filters.budgetCents === value ? "primary" : "neutral"}
            aria-pressed={filters.budgetCents === value}
            onClick={() => applyFilters({ budgetCents: value })}
          >
            {label}
          </Button>
        ))}
        <CustomBudget
          editing={editingBudget}
          onOpen={openBudget}
          onClose={closeBudget}
          budgetCents={filters.budgetCents}
          selected={
            !quickBudgets.some(({ value }) => value === filters.budgetCents)
          }
          onApply={(budgetCents) => applyFilters({ budgetCents })}
        />
      </div>
    </div>
  );
}
function FilterPanel({
  controls,
  guidedAvailable,
}: {
  controls: FilterControls;
  guidedAvailable: boolean;
}) {
  const { filters, applyFilters } = controls;
  return (
    <Card className="xl:flex-row xl:items-start">
      <div
        role="group"
        aria-labelledby="vitrine-prioridade"
        className="grid gap-gutter-sm xl:shrink-0"
      >
        <h3 id="vitrine-prioridade" className="text-label-lg">
          Prioridade em 1080p
        </h3>
        <div className="flex flex-wrap gap-gutter-sm">
          {prioritySchema.options.map((priority) => (
            <Button
              size="sm"
              key={priority}
              tone={filters.priority === priority ? "primary" : "neutral"}
              aria-pressed={filters.priority === priority}
              onClick={() => applyFilters({ priority })}
            >
              {priorityLabels[priority]}
            </Button>
          ))}
        </div>
      </div>
      <BudgetFilters controls={controls} />
      <div className="flex flex-wrap items-center gap-gutter-sm xl:self-end">
        <Button
          size="sm"
          tone="neutral"
          onClick={() =>
            applyFilters({
              ...defaultShowcaseFilters,
              budgetCents: undefined,
            })
          }
        >
          Limpar filtros
        </Button>
        {guidedAvailable && (
          <Link
            href={guidedReviewHref(filters)}
            className="text-label-lg underline"
          >
            Revisar no Modo Guiado
          </Link>
        )}
      </div>
    </Card>
  );
}
function selectionUrl(patch: Partial<ShowcaseFilters> = {}) {
  // A URL já reflete o último clique, mesmo antes da próxima renderização.
  const url = new URL(window.location.href);
  const current = readShowcaseFilters(url.searchParams);
  url.search = writeShowcaseFilters(
    { ...current, ...patch },
    url.searchParams,
  ).toString();
  return url;
}
function useShowcaseFilters(params: URLSearchParams) {
  const filters = readShowcaseFilters(params);
  const [editingBudget, setEditingBudget] = useState(false);
  useEffect(() => {
    const url = selectionUrl();
    if (url.href !== window.location.href)
      window.history.replaceState(null, "", url);
  }, [params]);

  useEffect(() => {
    function resetBudgetEditor() {
      setEditingBudget(false);
    }
    window.addEventListener("popstate", resetBudgetEditor);
    return () => window.removeEventListener("popstate", resetBudgetEditor);
  }, []);

  function applyFilters(patch: Partial<ShowcaseFilters>) {
    setEditingBudget(false);
    const url = selectionUrl(patch);
    if (url.href !== window.location.href)
      window.history.pushState(null, "", url);
  }

  return {
    filters,
    editingBudget,
    openBudget() {
      setEditingBudget(true);
    },
    closeBudget() {
      setEditingBudget(false);
    },
    applyFilters,
  };
}
