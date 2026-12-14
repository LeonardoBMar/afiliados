"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
import { showcaseSchema, type Showcase, type ShowcaseFilters } from "./schemas";
import { ShowcaseResults } from "./showcase-results";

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
  simulation,
  guidedAvailable,
}: {
  initialKey: string;
  initialResult: Showcase | null;
  simulation: boolean;
  guidedAvailable: boolean;
}) {
  const params = useSearchParams();
  const filters = readShowcaseFilters(params);
  const selectionKey = writeShowcaseFilters(filters).toString();
  const [editingBudget, setEditingBudget] = useState(false);
  const [loaded, setLoaded] = useState<{
    key: string;
    result: Showcase | null;
  }>();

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

  useEffect(() => {
    if (!simulation || selectionKey === initialKey) return;

    const abort = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/vitrine?${selectionKey}`, {
          signal: abort.signal,
        });
        if (!response.ok) throw new Error("Resposta da vitrine indisponível");
        const result = showcaseSchema.parse(await response.json());
        if (!abort.signal.aborted) setLoaded({ key: selectionKey, result });
      } catch {
        if (!abort.signal.aborted)
          setLoaded({ key: selectionKey, result: null });
      }
    }
    void load();
    return () => abort.abort();
  }, [initialKey, selectionKey, simulation]);

  const result =
    !simulation || selectionKey === initialKey
      ? initialResult
      : loaded?.key === selectionKey
        ? loaded.result
        : undefined;

  function applyFilters(patch: Partial<ShowcaseFilters>) {
    setEditingBudget(false);
    const url = selectionUrl(patch);
    if (url.href !== window.location.href)
      window.history.pushState(null, "", url);
  }

  return (
    <section
      id="vitrine"
      aria-labelledby="vitrine-titulo"
      className="mx-auto grid w-full max-w-6xl gap-gutter-lg text-left"
    >
      <div className="grid gap-gutter-md">
        <h2
          id="vitrine-titulo"
          className="text-headline-lg-mobile md:text-headline-lg"
        >
          Qual jogo você quer rodar?
        </h2>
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
                type="button"
                className="group overflow-hidden rounded-lg border border-outline-control bg-surface-container-low text-left text-label-lg text-on-surface hover:border-on-surface aria-pressed:border-primary motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                aria-pressed={selected}
                onClick={() => applyFilters({ game })}
              >
                <GameScenery game={game} />
                <span className="flex min-h-11 items-center justify-between gap-gutter-sm px-gutter-md group-aria-pressed:bg-primary group-aria-pressed:text-on-primary">
                  {games[game]}
                  {selected && <Check size={18} aria-hidden="true" />}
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
        <h2 className="text-headline-lg-mobile md:text-headline-lg">
          Configurações para {games[filters.game]} em 1080p
        </h2>
        {simulation && (
          <p className="text-body-sm text-on-surface-variant">
            Dados de demonstração
          </p>
        )}
        <div role="status" className="min-h-38">
          <ShowcaseResults result={result} />
        </div>
      </div>
    </section>
  );
}
