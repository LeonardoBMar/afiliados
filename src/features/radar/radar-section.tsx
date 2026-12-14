import { ArrowRight, Radar } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { isDevelopment } from "@/lib/env/server";
import { readRadar } from "./dal";
import {
  RadarOfferGrid,
  radarEmptyMessage,
  radarGridClasses,
} from "./offer-grid";
import type { RadarScenario } from "./preview-scenarios";
import { RadarRetry } from "./radar-retry";
import type { RadarRequest } from "./schemas";

const demonstrationSearchHref = "/design-system/radar?ofertas=1";

export function RadarSection({
  scenario = "full-radar",
  view = "highlights",
}: {
  scenario?: RadarScenario;
  view?: RadarRequest["view"];
} = {}) {
  const highlights = view === "highlights";
  return (
    <section
      id="radar-de-ofertas"
      aria-labelledby="radar-titulo"
      className="mx-auto grid w-full max-w-6xl scroll-mt-28 gap-gutter-lg"
    >
      <header className="flex flex-wrap items-end justify-between gap-gutter-md border-b border-outline-variant pb-gutter-md">
        <div className="flex min-w-0 items-start gap-gutter-md">
          <span className="grid size-11 shrink-0 place-items-center rounded-md border border-outline-variant bg-surface-container text-on-surface">
            <Radar size={22} aria-hidden="true" />
          </span>
          <div className="grid gap-gutter-xs">
            {highlights ? (
              <h2
                id="radar-titulo"
                className="text-headline-lg-mobile md:text-headline-lg"
              >
                Radar de Ofertas
              </h2>
            ) : (
              <h1
                id="radar-titulo"
                className="text-headline-lg-mobile md:text-headline-lg"
              >
                Busca de ofertas
              </h1>
            )}
            <p className="text-body-md text-on-surface-variant">
              {highlights
                ? "Componentes e periféricos com preços conferidos no PIX."
                : "Filtro ativo: ofertas válidas por modelo."}
            </p>
          </div>
        </div>
        {highlights && isDevelopment && (
          // O destino público será /busca?ofertas=1 quando a busca estiver disponível.
          <Link
            href={demonstrationSearchHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-control border border-outline-control px-4 text-label-lg text-on-surface hover:bg-surface-container-high"
          >
            Ver todas <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </header>
      {isDevelopment && (
        <p className="text-body-sm text-on-surface-variant">
          Dados de demonstração · Imagens ilustrativas
        </p>
      )}
      <Suspense fallback={<RadarSkeleton />}>
        <RadarResults scenario={scenario} view={view} />
      </Suspense>
    </section>
  );
}

async function RadarResults({
  scenario,
  view,
}: {
  scenario: RadarScenario;
  view: RadarRequest["view"];
}) {
  const result = await readRadar(view, scenario).catch(() => null);
  if (!result) return <RadarRetry scenario={scenario} view={view} />;
  if (result.status === "empty") {
    return (
      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg">
        <p role="status" className="text-body-md text-on-surface-variant">
          {radarEmptyMessage}
        </p>
      </div>
    );
  }
  return <RadarOfferGrid cards={result.cards} scenario={scenario} />;
}

function RadarSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Carregando ofertas do Radar…
      </p>
      <div className={radarGridClasses} aria-hidden="true">
        {["one", "two", "three", "four"].map((key) => (
          <Card key={key}>
            <div className="aspect-4/3 rounded-md bg-surface-container" />
            <div className="grid gap-gutter-sm">
              <div className="h-3 w-20 rounded-sm bg-surface-container" />
              <div className="h-6 w-3/4 rounded-sm bg-surface-container" />
            </div>
            <div className="grid gap-gutter-sm">
              <div className="h-5 w-28 rounded-sm bg-surface-container" />
              <div className="h-4 w-32 rounded-sm bg-surface-container" />
              <div className="h-4 w-40 max-w-full rounded-sm bg-surface-container" />
              <div className="mt-gutter-sm h-11 rounded-control bg-surface-container" />
              <div className="h-8 w-3/4 rounded-sm bg-surface-container" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
