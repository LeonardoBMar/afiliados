"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { gameSchema, prioritySchema } from "../catalog/schemas";
import { CustomBudget } from "./custom-budget";
import {
  defaultShowcaseFilters,
  guidedReviewHref,
  readShowcaseFilters,
  writeShowcaseFilters,
} from "./filters";
import { GameScenery } from "./game-scenery";
import type { ShowcaseFilters } from "./schemas";
import {
  type InitialShowcase,
  ShowcaseResultPanel,
} from "./showcase-result-panel";

const games = { cs2: "CS2", valorant: "Valorant" };
const priorities = { fluidez: "Fluidez", qualidade: "Qualidade de imagem" };
const quickBudgets = [
  { value: undefined, label: "Qualquer orçamento" },
  { value: 300000, label: "Até R$ 3 mil" },
  { value: 400000, label: "Até R$ 4 mil" },
  { value: 500000, label: "Até R$ 5 mil" },
];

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

export function ShowcaseControls({
  initialKey,
  initialResult,
  initialScenario,
  simulation,
  guidedAvailable,
}: {
  initialKey: string;
  initialResult: InitialShowcase;
  initialScenario: string | null;
  simulation: boolean;
  guidedAvailable: boolean;
}) {
  const params = useSearchParams();
  const filters = readShowcaseFilters(params);
  const selectionKey = writeShowcaseFilters(filters).toString();
  const scenario = simulation ? params.get("vitrineCenario") : null;
  const [editingBudget, setEditingBudget] = useState(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const otherGame = useRef<HTMLButtonElement>(null);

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

  const useInitial =
    !simulation ||
    (selectionKey === initialKey && scenario === initialScenario);

  function applyFilters(patch: Partial<ShowcaseFilters>) {
    setEditingBudget(false);
    const url = selectionUrl(patch);
    if (url.href !== window.location.href)
      window.history.pushState(null, "", url);
  }

  function focusResults() {
    const heading = resultHeading.current;
    if (!heading) return;

    const { top, bottom } = heading.getBoundingClientRect();
    const safeTop = Number.parseFloat(
      getComputedStyle(heading).scrollMarginTop,
    );
    if (top < safeTop || bottom > window.innerHeight)
      heading.scrollIntoView({ block: "start" });
    heading.focus({ preventScroll: true });
  }

  return (
    <section
      id="vitrine"
      aria-labelledby="vitrine-titulo"
      className="mx-auto grid w-full max-w-6xl gap-gutter-lg text-left"
    >
      <div className="grid gap-gutter-md">
        <div className="space-y-gutter-xs">
          <h2
            id="vitrine-titulo"
            tabIndex={-1}
            className="scroll-mt-28 text-headline-lg-mobile md:text-headline-lg"
          >
            Qual jogo você quer rodar?
          </h2>
          <p className="text-body-md text-on-surface-variant">
            Escolha um jogo para explorar as torres em 1080p. Imagens
            ilustrativas.
          </p>
        </div>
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
                ref={selected ? undefined : otherGame}
                type="button"
                className="group overflow-hidden rounded-lg border border-outline-control bg-surface-container-low text-left text-label-lg text-on-surface hover:border-on-surface aria-pressed:border-primary motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                aria-pressed={selected}
                onClick={() => applyFilters({ game })}
              >
                <GameScenery game={game} />
                <span className="flex min-h-14 items-center justify-between gap-gutter-sm px-gutter-md text-title-md">
                  {games[game]}
                  <span className="grid size-6 place-items-center rounded-full border border-outline-control group-aria-pressed:border-primary group-aria-pressed:bg-primary group-aria-pressed:text-on-primary">
                    {selected && <Check size={16} aria-hidden="true" />}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <Card>
        <div
          role="group"
          aria-labelledby="vitrine-prioridade"
          className="grid gap-gutter-sm"
        >
          <h3 id="vitrine-prioridade" className="text-label-lg">
            Prioridade em 1080p
          </h3>
          <div className="flex flex-wrap gap-gutter-sm">
            {prioritySchema.options.map((priority) => (
              <Button
                key={priority}
                tone={filters.priority === priority ? "primary" : "neutral"}
                aria-pressed={filters.priority === priority}
                onClick={() => applyFilters({ priority })}
              >
                {priorities[priority]}
              </Button>
            ))}
          </div>
        </div>
        <div
          role="group"
          aria-labelledby="vitrine-orcamento"
          className="grid gap-gutter-sm"
        >
          <h3 id="vitrine-orcamento" className="text-label-lg">
            Orçamento
          </h3>
          <div className="flex flex-wrap gap-gutter-sm">
            {quickBudgets.map(({ value, label }) => (
              <Button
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
              onOpen={() => setEditingBudget(true)}
              onClose={() => setEditingBudget(false)}
              budgetCents={filters.budgetCents}
              selected={
                !quickBudgets.some(({ value }) => value === filters.budgetCents)
              }
              onApply={(budgetCents) => applyFilters({ budgetCents })}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Button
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
      <div className="grid gap-gutter-md">
        <h2
          ref={resultHeading}
          tabIndex={-1}
          className="scroll-mt-28 text-headline-lg-mobile md:text-headline-lg"
        >
          Configurações para {games[filters.game]} em 1080p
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
          onChangeBudget={() => setEditingBudget(true)}
          onViewGames={() => otherGame.current?.focus()}
        />
      </div>
    </section>
  );
}
