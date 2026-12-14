import { Suspense } from "react";
import { ShowcaseSkeleton } from "./showcase-skeleton";
import { isDevelopment } from "@/lib/env/server";
import { readShowcaseFilters, writeShowcaseFilters } from "./filters";
import { readShowcase } from "./read-showcase.server";
import { ShowcaseControls } from "./showcase-controls";
import { ShowcaseCards } from "./showcase-results";

type ShowcaseProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  guidedAvailable?: boolean;
};

export function ShowcaseSection(props: ShowcaseProps) {
  return (
    <section
      id="vitrine"
      aria-labelledby="vitrine-titulo"
      className="grid w-full gap-gutter-lg text-left"
    >
      <div className="space-y-gutter-xs">
        <h2
          id="vitrine-titulo"
          tabIndex={-1}
          className="scroll-mt-28 text-headline-lg-mobile md:text-headline-lg"
        >
          Qual jogo você quer rodar?
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Escolha um jogo para explorar as torres em 1080p. Imagens
          ilustrativas.
        </p>
      </div>
      <Suspense fallback={<ShowcaseSkeleton initial />}>
        <ShowcaseContent {...props} />
      </Suspense>
    </section>
  );
}

async function ShowcaseContent({
  searchParams,
  guidedAvailable = false,
}: ShowcaseProps) {
  const params = new URLSearchParams();
  for (const [name, values] of Object.entries(await searchParams)) {
    for (const value of [values].flat()) {
      if (value !== undefined) params.append(name, value);
    }
  }
  const filters = readShowcaseFilters(params);
  const initial = await readShowcase(filters, params).catch(() => null);

  return (
    <ShowcaseControls
      initialKey={writeShowcaseFilters(filters).toString()}
      initialResult={
        initial?.status === "available"
          ? {
              status: "rendered",
              content: (
                <ShowcaseCards result={initial} simulation={isDevelopment} />
              ),
            }
          : initial
      }
      initialScenario={isDevelopment ? params.get("vitrineCenario") : null}
      simulation={isDevelopment}
      guidedAvailable={guidedAvailable}
    />
  );
}
