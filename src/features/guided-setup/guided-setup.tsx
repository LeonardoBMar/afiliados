import {
  Check,
  FlaskConical,
  Gauge,
  Image as ImageIcon,
  Wallet,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { gameSchema } from "@/features/catalog/schemas";
import { GameScenery } from "@/features/showcase/game-scenery";
import { InitialRecommendation } from "./initial-recommendation";

const games = {
  cs2: { label: "CS2", accessibleName: "CS2 — Counter-Strike 2" },
  valorant: { label: "Valorant", accessibleName: "Valorant" },
} satisfies Record<
  (typeof gameSchema.options)[number],
  { label: string; accessibleName: string }
>;
const gameSizes =
  "(min-width: 1280px) 234px, (min-width: 1024px) calc(20.83vw - 32px), (min-width: 768px) 344px, (min-width: 640px) calc(50vw - 39px), calc(50vw - 23px)";

export function GuidedSetup() {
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
        <section
          aria-label="Suas preferências"
          className="grid min-w-0 gap-gutter-xl lg:col-span-5"
        >
          <fieldset className="min-w-0">
            <legend className="mb-3">
              <h2 className="text-title-md">1. Qual é o seu jogo principal?</h2>
            </legend>
            <div className="flex flex-wrap gap-3">
              {gameSchema.options.map((game) => (
                <label
                  key={game}
                  className="group relative block min-w-0 grow basis-30 cursor-pointer rounded-md border border-outline-control bg-surface-container-low inset-shadow-specular hover:border-on-surface has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-info motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                >
                  <input
                    type="radio"
                    name="jogo"
                    value={game}
                    aria-label={games[game].accessibleName}
                    className="sr-only"
                  />
                  <span className="block overflow-hidden rounded-md group-has-checked:[&_img]:opacity-100">
                    <GameScenery game={game} sizes={gameSizes} />
                  </span>
                  <span className="flex flex-wrap items-center justify-between gap-x-2 px-3 py-2.5 text-label-lg">
                    {games[game].label}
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
          </fieldset>

          <Card className="gap-gutter-md max-sm:p-gutter-md">
            <CardHeader>
              <h2 className="text-title-md">2. Qual é seu orçamento máximo?</h2>
              <p className="text-body-sm text-on-surface-variant">
                Considere só o valor das peças da torre.
              </p>
            </CardHeader>
            <CardBody>
              <p className="flex items-center gap-gutter-sm rounded-control border border-outline-variant bg-surface px-3 py-2.5 text-label-md text-on-surface-variant">
                <Wallet size={16} className="shrink-0" aria-hidden="true" />
                Teto em aberto
              </p>
            </CardBody>
          </Card>

          <div className="grid gap-3">
            <h2 className="text-title-md">3. O que você prefere em 1080p?</h2>
            <ul className="grid grid-cols-2 divide-x divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-low p-1 inset-shadow-specular sm:rounded-full">
              <li className="flex flex-wrap items-center justify-center gap-gutter-xs px-2 py-2.5 text-center text-label-md text-on-surface-variant sm:gap-gutter-sm">
                <Gauge size={16} aria-hidden="true" />
                Fluidez
              </li>
              <li className="flex flex-wrap items-center justify-center gap-gutter-xs px-2 py-2.5 text-center text-label-md text-on-surface-variant sm:gap-gutter-sm">
                <ImageIcon size={16} aria-hidden="true" />
                Qualidade de imagem
              </li>
            </ul>
          </div>
        </section>

        <InitialRecommendation />
      </div>
    </main>
  );
}
