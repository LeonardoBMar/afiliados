import { CompactFooter, FullFooter } from "@/features/footer/footer";
import { Layers } from "./artwork";
import { ButtonExample, CardExample, InputExample } from "./card-examples";
import { CatalogSection } from "./catalog-section";
import { HeaderExample } from "./header-example";
import { HomeExample } from "./home-example";
import { Navigation } from "./navigation";
import { ColorScale, Measures, TypeScale } from "./scales";
import { catalogSections } from "./sections";

type CatalogProps = { buildCounts: readonly number[] };
export function Catalog({ buildCounts }: CatalogProps) {
  return (
    <div
      id="inicio"
      className="mx-auto w-full max-w-7xl px-gutter-md pt-4 pb-section sm:px-page-margin"
    >
      <Navigation />
      <main id="conteudo" tabIndex={-1}>
        <div className="flex items-center justify-between gap-gutter-lg py-12 md:py-10">
          <div className="space-y-4">
            <p className="flex items-center gap-2 font-mono text-mono-xs tracking-widest text-on-surface-variant uppercase">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-success"
              />
              <span translate="no">KuroTech BR</span>
            </p>
            <h1 className="text-display-lg-mobile md:text-display-lg">
              Sistema de design
            </h1>
            <p className="max-w-md text-body-lg text-pretty text-on-surface-variant">
              Teste os componentes e compare a paleta nos temas Obsidian e
              Alabaster.
            </p>
          </div>
          <Layers />
        </div>
        <div className="grid min-w-0 gap-section">
          <HeaderExample buildCounts={buildCounts} />
          <HomeExample />
          <CatalogSection {...catalogSections.components}>
            <div className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
              <ButtonExample />
              <InputExample />
              <CardExample />
            </div>
          </CatalogSection>
          <ColorScale />
          <TypeScale />
          <Measures />
          <CatalogSection {...catalogSections.footers}>
            <section
              aria-labelledby="rodape-completo"
              className="space-y-gutter-sm"
            >
              <h3 id="rodape-completo" className="text-title-md">
                Rodapé completo
              </h3>
              <FullFooter heading="h4" />
            </section>
            <section
              aria-labelledby="rodape-compacto"
              className="space-y-gutter-sm"
            >
              <h3 id="rodape-compacto" className="text-title-md">
                Rodapé compacto
              </h3>
              <p className="text-on-surface-variant">
                Modo Guiado e Modo Bancada
              </p>
              <CompactFooter />
            </section>
          </CatalogSection>
        </div>
      </main>
      <footer className="mt-section flex justify-end border-t border-outline-variant pt-6">
        <a
          href="#inicio"
          className="text-label-lg text-on-surface-variant hover:text-on-surface"
        >
          Voltar ao topo <span aria-hidden="true">&#8593;</span>
        </a>
      </footer>
    </div>
  );
}
