import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardBody, CardFooter, CardHeader } from "@/components/ui/card";
import { isDevelopment } from "@/lib/env/server";
import { formatBrlFromCents } from "@/lib/format-currency";
import { GraphicsCard, Layers } from "@/features/design-system/artwork";
import {
  ButtonExample,
  InputExample,
  SaveExample,
  ThemeSwitch,
} from "@/features/design-system/examples";
import {
  ColorScale,
  TypeScale,
  Measures,
} from "@/features/design-system/scales";

export function generateMetadata(): Metadata {
  if (!isDevelopment) return {};

  return {
    title: "Sistema de design",
    robots: { index: false, follow: false },
  };
}

const sections = [
  ["componentes", "Componentes"],
  ["cores", "Cores"],
  ["tipografia", "Tipografia"],
  ["medidas", "Medidas"],
] as const;

function Navigation() {
  return (
    <header className="sticky top-4 z-10">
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

function CardExample() {
  const price = formatBrlFromCents(189900);

  return (
    <Card>
      <CardHeader>
        <h3 className="text-headline-md">Cartão de produto</h3>
        <code className="text-mono-xs text-on-surface-variant" translate="no">
          Card
        </code>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <div className="flex flex-1 items-center justify-center rounded-md bg-surface-container p-3">
          <GraphicsCard />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-title-lg" translate="no">
            GeForce RTX 4060
          </p>
          <span
            className="font-mono text-mono-xs text-on-surface-variant"
            translate="no"
          >
            8&nbsp;GB GDDR6
          </span>
        </div>
      </CardBody>
      <CardFooter className="justify-between">
        <SaveExample />
        <span className="ml-auto text-right font-mono text-mono-lg tabular-nums">
          {price}
        </span>
      </CardFooter>
    </Card>
  );
}

export default function DesignSystemPage() {
  if (!isDevelopment) notFound();

  return (
    <div
      id="inicio"
      className="mx-auto w-full max-w-7xl px-gutter-md pt-4 pb-section sm:px-page-margin"
    >
      <Navigation />
      <main id="conteudo" className="scroll-mt-28">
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
          <section
            className="scroll-mt-28 space-y-6"
            id="componentes"
            aria-labelledby="componentes-titulo"
          >
            <h2
              id="componentes-titulo"
              className="text-headline-lg-mobile md:text-headline-lg"
            >
              Componentes
            </h2>
            <div className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
              <ButtonExample />
              <InputExample />
              <CardExample />
            </div>
          </section>
          <ColorScale />
          <TypeScale />
          <Measures />
        </div>
      </main>
      <footer className="mt-section flex justify-end border-t border-outline-variant pt-6">
        <a
          href="#inicio"
          className="text-label-lg text-on-surface-variant hover:text-on-surface"
        >
          Voltar ao topo ↑
        </a>
      </footer>
    </div>
  );
}
