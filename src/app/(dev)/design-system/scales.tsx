import { Card } from "@/components/ui/card";

const colors = [
  ["surface", "bg-surface"],
  ["surface-container-low", "bg-surface-container-low"],
  ["surface-container", "bg-surface-container"],
  ["surface-container-high", "bg-surface-container-high"],
  ["on-surface", "bg-on-surface"],
  ["on-surface-variant", "bg-on-surface-variant"],
  ["primary", "bg-primary"],
  ["primary-hover", "bg-primary-hover"],
  ["on-primary", "bg-on-primary"],
  ["secondary", "bg-secondary"],
  ["on-secondary", "bg-on-secondary"],
  ["outline", "bg-outline"],
  ["outline-variant", "bg-outline-variant"],
  ["outline-control", "bg-outline-control"],
  ["success", "bg-success"],
  ["on-success", "bg-on-success"],
  ["success-container", "bg-success-container"],
  ["on-success-container", "bg-on-success-container"],
  ["info", "bg-info"],
  ["on-info", "bg-on-info"],
  ["warning", "bg-warning"],
  ["on-warning", "bg-on-warning"],
  ["error", "bg-error"],
  ["on-error", "bg-on-error"],
  ["error-text", "bg-error-text"],
  ["disabled", "bg-disabled"],
  ["on-disabled", "bg-on-disabled"],
] as const;

export function ColorScale() {
  return (
    <section
      id="cores"
      aria-labelledby="cores-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2 id="cores-titulo" className="text-headline-md">
        Cores semânticas
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {colors.map(([name, token]) => (
          <li key={name} className="space-y-2">
            <div
              className={`h-16 rounded-md border border-outline-variant ${token}`}
            />
            <code
              className="block text-mono-xs text-on-surface-variant"
              translate="no"
            >
              {name}
            </code>
          </li>
        ))}
      </ul>
    </section>
  );
}

const typography = [
  ["text-display-lg", "Display"],
  ["text-display-lg-mobile", "Display móvel"],
  ["text-headline-lg", "Título"],
  ["text-headline-lg-mobile", "Título móvel"],
  ["text-headline-md", "Seção"],
  ["text-title-lg", "Montar PC"],
  ["text-title-md", "Placa de vídeo"],
  ["text-body-lg", "Escolha as peças."],
  ["text-body-md", "Compare preços."],
  ["text-body-sm", "Sem frete"],
  ["text-label-lg", "Ver na loja"],
  ["text-label-md", "Disponível"],
  ["text-label-sm", "Novo"],
  [
    "text-mono-lg",
    new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(1899),
  ],
  ["text-mono-md", "420\u00a0W / 650\u00a0W"],
  ["text-mono-sm", "180\u00a0FPS"],
  ["text-mono-xs", "AM4 · DDR4"],
] as const;

export function TypeScale() {
  return (
    <section
      id="tipografia"
      aria-labelledby="tipografia-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2 id="tipografia-titulo" className="text-headline-md">
        Tipografia
      </h2>
      <Card>
        <ul className="gap-x-12 divide-outline-variant sm:divide-y lg:columns-2 lg:divide-y-0">
          {typography.map(([token, sample]) => {
            const mono = token.startsWith("text-mono");
            return (
              <li
                key={token}
                className="flex min-h-14 break-inside-avoid flex-wrap items-center justify-between gap-2 py-3"
              >
                <span
                  className={`${token} ${mono ? "font-mono tabular-nums" : ""}`}
                >
                  {sample}
                </span>
                <code
                  className="text-mono-xs text-on-surface-variant"
                  translate="no"
                >
                  {mono ? "JetBrains Mono" : "Inter"} · {token}
                </code>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
  );
}

const radii = [
  ["rounded-sm", 6],
  ["rounded-control", 8],
  ["rounded-md", 12],
  ["rounded-lg", 16],
  ["rounded-xl", 24],
  ["rounded-full", null],
] as const;

const spacing = [
  ["w-gutter-xs", 4],
  ["w-gutter-sm", 8],
  ["w-gutter-md", 16],
  ["w-gutter-lg", 24],
  ["w-gutter-xl", 32],
  ["w-page-margin", 32],
  ["w-section", 64],
] as const;

export function Measures() {
  return (
    <section
      id="medidas"
      aria-labelledby="medidas-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2 id="medidas-titulo" className="text-headline-md">
        Medidas
      </h2>
      <div className="grid gap-gutter-lg md:grid-cols-2">
        <Card>
          <h3 className="text-title-lg">Raios</h3>
          <ul className="grid grid-cols-2 gap-6 text-center font-mono text-mono-xs tabular-nums sm:grid-cols-3">
            {radii.map(([token, radius]) => (
              <li key={token} className="grid justify-items-center gap-2">
                <div
                  className={`h-12 w-20 border border-outline-control bg-surface-container-high ${token}`}
                />
                <code translate="no">{token}</code>
                <span className="text-on-surface-variant">
                  {radius ? <>{radius}&nbsp;px</> : "Pílula"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <h3 className="text-title-lg">Espaçamento</h3>
          <ul className="grid flex-1 content-between gap-4 font-mono text-mono-sm tabular-nums">
            {spacing.map(([token, width]) => (
              <li
                key={token}
                className="flex items-center justify-between gap-2"
              >
                <code className="w-28" translate="no">
                  {token.slice(2)}
                </code>
                <div className="w-16">
                  <div className={`h-3 rounded-sm bg-info ${token}`} />
                </div>
                <span className="text-on-surface-variant">{width}&nbsp;px</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}
