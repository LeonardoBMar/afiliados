import { ThemeSwitch } from "./examples";

const sections = [
  ["componentes", "Componentes"],
  ["cores", "Cores"],
  ["tipografia", "Tipografia"],
  ["medidas", "Medidas"],
] as const;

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
        <a
          href="#inicio"
          className="inline-flex items-center gap-2 text-title-md tracking-tight hover:text-info"
          translate="no"
        >
          <svg
            aria-hidden="true"
            className="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          >
            <rect x="3" y="3" width="18" height="18" rx="4" />
            <path d="M8 8v8m0-4 5-4m-2.5 2.5 5 5.5" />
          </svg>
          KuroTech BR
        </a>
        <div className="hidden gap-1 md:flex">
          {sections.map(([id, name]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-full px-3 py-2 text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface"
            >
              {name}
            </a>
          ))}
        </div>
        <ThemeSwitch />
      </nav>
    </header>
  );
}
