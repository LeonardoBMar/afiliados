import { FlaskConical } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import { toUrlSearchParams } from "@/lib/page-search-params";
import { GuidedForm } from "./form/guided-form";
import { InitialRecommendation } from "./result/initial-recommendation";
import { guidedDemoScenarioSchema } from "./schemas";
import type { PageSearchParams } from "@/lib/page-search-params";
type SearchParams = Promise<PageSearchParams>;
type GuidedSetupProps = { searchParams: SearchParams };
export function GuidedSetup({ searchParams }: GuidedSetupProps) {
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
            <section
              className="grid gap-gutter-md text-on-surface-variant lg:col-span-7"
              aria-label="Preferências para a torre"
            >
              <h2 className="text-title-md text-on-surface">
                Escolha seu perfil para jogar em 1080p
              </h2>
              <ol className="grid gap-gutter-sm">
                <li>1. Jogo principal — CS2 ou Valorant.</li>
                <li>
                  2. Teto para as peças no PIX, sem frete, montagem, sistema
                  operacional ou periféricos.
                </li>
                <li>3. Prioridade — Fluidez ou Qualidade de imagem.</li>
              </ol>
              <a
                href="/como-funciona"
                className="w-fit underline underline-offset-4 [@media(scripting:enabled)]:hidden"
              >
                Como funciona a recomendação
              </a>
              <p
                role="status"
                className="hidden [@media(scripting:enabled)]:block"
              >
                Carregando preferências…
              </p>
              <noscript>
                Ative o JavaScript para preencher o formulário e consultar as
                configurações.
              </noscript>
            </section>
          }
        >
          <GuidedFormFromUrl searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
async function GuidedFormFromUrl({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = toUrlSearchParams(await searchParams);
  const answers = readGuidedAnswers(params);
  const scenarios = params.getAll("guiadoCenario");
  const scenario =
    guidedDemoScenarioSchema.safeParse(
      scenarios.length === 1 ? scenarios[0] : undefined,
    ).data ?? "available";
  await connection();
  const scope = crypto.randomUUID();
  return (
    <GuidedForm initialAnswers={answers} demo={{ scope, scenario }}>
      <InitialRecommendation />
    </GuidedForm>
  );
}
