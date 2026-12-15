import {
  type PageSearchParams,
  toUrlSearchParams,
} from "@/lib/page-search-params";
import { FlaskConical } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import type { GuidedSubmission } from "./schemas";
import { consultGuidedSetup } from "./actions";
import { GuidedForm } from "./guided-form";
import { InitialRecommendation } from "./initial-recommendation";

type SearchParams = Promise<PageSearchParams>;

async function GuidedFormFromUrl({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = toUrlSearchParams(await searchParams);
  const answers = readGuidedAnswers(params);
  const scenarios = params.getAll("guiadoCenario");
  const scenario =
    scenarios.length === 1 &&
    (scenarios[0] === "composicao-detalhada" || scenarios[0] === "evidencias")
      ? scenarios[0]
      : "available";
  await connection();
  const scope = crypto.randomUUID();
  async function consultAction(submission: GuidedSubmission) {
    "use server";
    return consultGuidedSetup(scope, submission, scenario);
  }
  return (
    <GuidedForm
      key={JSON.stringify(answers)}
      initialAnswers={answers}
      consultAction={consultAction}
    >
      <InitialRecommendation />
    </GuidedForm>
  );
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
      </div>
    </main>
  );
}
