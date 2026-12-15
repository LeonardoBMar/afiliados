import { FlaskConical } from "lucide-react";
import { Suspense } from "react";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import { GuidedForm } from "./guided-form";
import { InitialRecommendation } from "./initial-recommendation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function GuidedFormFromUrl({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) {
      for (const entry of value) params.append(name, entry);
    } else if (value !== undefined) {
      params.set(name, value);
    }
  }
  const answers = readGuidedAnswers(params);
  return <GuidedForm key={JSON.stringify(answers)} initialAnswers={answers} />;
}

export function GuidedSetup({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main
      id="conteudo"
      data-guided-setup
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl flex-1 scroll-mt-24 px-gutter-md pt-10 pb-20 sm:px-page-margin lg:max-w-7xl lg:pt-14"
    >
      <div className="mb-gutter-xl grid gap-gutter-sm lg:mb-10">
        <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs">
          <p className="font-mono text-mono-xs text-info">
            MODO GUIADO · 1080p
          </p>
          <p className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface-variant">
            <FlaskConical size={14} aria-hidden="true" />
            Demonstração
          </p>
        </div>
        <h1 className="text-headline-lg-mobile md:text-headline-lg">
          Como você quer jogar?
        </h1>
        <p className="max-w-prose text-on-surface-variant">
          Indique seu jogo, o teto para as peças da torre e o que você prioriza
          em 1080p.
        </p>
        <p className="text-body-sm text-on-surface-variant">
          A recomendação será liberada em uma próxima etapa.
        </p>
      </div>

      <div className="grid items-start gap-10 lg:grid-cols-12">
        <Suspense
          fallback={
            <p
              role="status"
              className="text-body-sm text-on-surface-variant lg:col-span-5"
            >
              Carregando preferências…
            </p>
          }
        >
          <GuidedFormFromUrl searchParams={searchParams} />
        </Suspense>
        <InitialRecommendation />
      </div>
    </main>
  );
}
