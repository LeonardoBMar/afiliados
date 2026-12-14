import { Card } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";

const colorSwatchClasses = {
  surface: "bg-surface",
  "surface-container-low": "bg-surface-container-low",
  "surface-container": "bg-surface-container",
  "surface-container-high": "bg-surface-container-high",
  "on-surface": "bg-on-surface",
  "on-surface-variant": "bg-on-surface-variant",
  primary: "bg-primary",
  "primary-hover": "bg-primary-hover",
  "on-primary": "bg-on-primary",
  secondary: "bg-secondary",
  "on-secondary": "bg-on-secondary",
  outline: "bg-outline",
  "outline-variant": "bg-outline-variant",
  "outline-control": "bg-outline-control",
  success: "bg-success",
  "on-success": "bg-on-success",
  "success-container": "bg-success-container",
  "on-success-container": "bg-on-success-container",
  info: "bg-info",
  "on-info": "bg-on-info",
  warning: "bg-warning",
  "on-warning": "bg-on-warning",
  error: "bg-error",
  "on-error": "bg-on-error",
  "error-text": "bg-error-text",
  disabled: "bg-disabled",
  "on-disabled": "bg-on-disabled",
};

export function ColorScale() {
  return (
    <section
      id="cores"
      aria-labelledby="cores-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2
        id="cores-titulo"
        className="text-headline-lg-mobile md:text-headline-lg"
      >
        Cores semânticas
      </h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Object.entries(colorSwatchClasses).map(([name, swatchClass]) => (
          <li key={name} className="space-y-2">
            <div
              className={`h-16 rounded-md border border-outline-variant ${swatchClass}`}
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

const typographyClasses = {
  "text-display-lg": "text-display-lg",
  "text-display-lg-mobile": "text-display-lg-mobile",
  "text-headline-lg": "text-headline-lg",
  "text-headline-lg-mobile": "text-headline-lg-mobile",
  "text-headline-md": "text-headline-md",
  "text-title-lg": "text-title-lg",
  "text-title-md": "text-title-md",
  "text-body-lg": "text-body-lg",
  "text-body-md": "text-body-md",
  "text-body-sm": "text-body-sm",
  "text-label-lg": "text-label-lg",
  "text-label-md": "text-label-md",
  "text-label-sm": "text-label-sm",
  "text-mono-lg": "font-mono text-mono-lg tabular-nums",
  "text-mono-md": "font-mono text-mono-md tabular-nums",
  "text-mono-sm": "font-mono text-mono-sm tabular-nums",
  "text-mono-xs": "font-mono text-mono-xs tabular-nums",
};

type TypographyToken = keyof typeof typographyClasses;

const typographySamples: Record<TypographyToken, string> = {
  "text-display-lg": "Display",
  "text-display-lg-mobile": "Display móvel",
  "text-headline-lg": "Seção",
  "text-headline-lg-mobile": "Seção móvel",
  "text-headline-md": "Subseção",
  "text-title-lg": "GeForce RTX 4060",
  "text-title-md": "Placa de vídeo",
  "text-body-lg": "Escolha as peças.",
  "text-body-md": "Compare preços.",
  "text-body-sm": "Sem frete",
  "text-label-lg": "Ver na loja",
  "text-label-md": "Disponível",
  "text-label-sm": "Novo",
  "text-mono-lg": formatBrlFromCents(189900),
  "text-mono-md": "420\u00a0W / 650\u00a0W",
  "text-mono-sm": "180\u00a0FPS",
  "text-mono-xs": "AM4 · DDR4",
};

const typographyEntries = Object.entries(typographyClasses) as [
  TypographyToken,
  string,
][];

export function TypeScale() {
  return (
    <section
      id="tipografia"
      aria-labelledby="tipografia-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2
        id="tipografia-titulo"
        className="text-headline-lg-mobile md:text-headline-lg"
      >
        Tipografia
      </h2>
      <Card>
        <ul className="gap-x-12 divide-outline-variant sm:divide-y lg:columns-2 lg:divide-y-0">
          {typographyEntries.map(([token, sampleClass]) => {
            const mono = token.startsWith("text-mono");
            return (
              <li
                key={token}
                className="flex min-h-14 break-inside-avoid flex-wrap items-center justify-between gap-2 py-3"
              >
                <span className={sampleClass}>{typographySamples[token]}</span>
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

const radiusClasses = {
  "rounded-sm": "rounded-sm",
  "rounded-control": "rounded-control",
  "rounded-md": "rounded-md",
  "rounded-lg": "rounded-lg",
  "rounded-xl": "rounded-xl",
  "rounded-full": "rounded-full",
};

type RadiusToken = keyof typeof radiusClasses;

const radiusValues: Record<RadiusToken, number | null> = {
  "rounded-sm": 6,
  "rounded-control": 8,
  "rounded-md": 12,
  "rounded-lg": 16,
  "rounded-xl": 24,
  "rounded-full": null,
};

const radiusEntries = Object.entries(radiusClasses) as [RadiusToken, string][];

const spacingClasses = {
  "gutter-xs": "w-gutter-xs",
  "gutter-sm": "w-gutter-sm",
  "gutter-md": "w-gutter-md",
  "gutter-lg": "w-gutter-lg",
  "gutter-xl": "w-gutter-xl",
  "page-margin": "w-page-margin",
  section: "w-section",
};

type SpacingToken = keyof typeof spacingClasses;

const spacingValues: Record<SpacingToken, number> = {
  "gutter-xs": 4,
  "gutter-sm": 8,
  "gutter-md": 16,
  "gutter-lg": 24,
  "gutter-xl": 32,
  "page-margin": 32,
  section: 64,
};

const spacingEntries = Object.entries(spacingClasses) as [
  SpacingToken,
  string,
][];

export function Measures() {
  return (
    <section
      id="medidas"
      aria-labelledby="medidas-titulo"
      className="scroll-mt-28 space-y-6"
    >
      <h2
        id="medidas-titulo"
        className="text-headline-lg-mobile md:text-headline-lg"
      >
        Medidas
      </h2>
      <div className="grid gap-gutter-lg md:grid-cols-2">
        <Card>
          <h3 className="text-headline-md">Raios</h3>
          <ul className="grid grid-cols-2 gap-6 text-center font-mono text-mono-xs tabular-nums sm:grid-cols-3">
            {radiusEntries.map(([token, radiusClass]) => {
              const radius = radiusValues[token];
              return (
                <li key={token} className="grid justify-items-center gap-2">
                  <div
                    className={`h-12 w-20 border border-outline-control bg-surface-container-high ${radiusClass}`}
                  />
                  <code translate="no">{token}</code>
                  <span className="text-on-surface-variant">
                    {radius ? <>{radius}&nbsp;px</> : "Pílula"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <h3 className="text-headline-md">Espaçamento</h3>
          <ul className="grid flex-1 content-between gap-4 font-mono text-mono-sm tabular-nums">
            {spacingEntries.map(([name, spacingClass]) => (
              <li
                key={name}
                className="flex items-center justify-between gap-2"
              >
                <code className="w-28" translate="no">
                  {name}
                </code>
                <div className="w-16">
                  <div className={`h-3 rounded-sm bg-info ${spacingClass}`} />
                </div>
                <span className="text-right text-on-surface-variant">
                  {spacingValues[name]}&nbsp;px
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}
