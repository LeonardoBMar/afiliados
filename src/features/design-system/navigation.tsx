import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";

import { catalogSections } from "./sections";

export function Navigation() {
  return (
    <header id="catalog-navigation" className="sticky top-4 z-10">
      <a
        href="#conteudo"
        className="sr-only rounded-control bg-primary text-on-primary focus-visible:not-sr-only focus-visible:absolute focus-visible:z-10 focus-visible:p-4"
      >
        Ir para o conteúdo
      </a>
      <nav
        aria-label="Catálogo"
        className="flex items-center justify-between gap-2 rounded-full border border-outline-variant bg-surface-container/95 py-2 pr-2 pl-5 inset-shadow-specular backdrop-blur-xl"
      >
        <div className="flex shrink-0 text-title-md">
          <Brand href="#inicio" />
        </div>
        <div className="hidden flex-wrap justify-center gap-1 md:flex">
          {Object.values(catalogSections).map(({ id, title }) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-full px-2 py-1 text-label-md whitespace-nowrap text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface xl:px-3 xl:py-2 xl:text-label-lg"
            >
              {title}
            </a>
          ))}
        </div>
        <ThemeSwitch />
      </nav>
    </header>
  );
}
