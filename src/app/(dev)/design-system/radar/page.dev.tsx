import { Suspense } from "react";
import { Header } from "@/features/navigation/header";
import { radarScenarioSchema } from "@/features/radar/preview-scenarios";
import { RadarDemoLink } from "@/features/radar/radar-demo-link";
import { RadarSection } from "@/features/radar/radar-section";
import { ShowcaseSection } from "@/features/showcase/showcase-section";
import type { PageSearchParams } from "@/lib/page-search-params";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Demonstração do Radar de Ofertas",
  robots: { index: false, follow: false },
};

type PreviewProps = {
  searchParams: Promise<PageSearchParams>;
};

export default function RadarPreview({ searchParams }: PreviewProps) {
  return (
    <>
      <Header home={false} />
      <main className="mx-auto grid w-full max-w-7xl gap-section px-gutter-md py-section sm:px-page-margin">
        <Suspense fallback={<p role="status">Carregando demonstração…</p>}>
          <Preview searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Preview({ searchParams }: PreviewProps) {
  const params = await searchParams;
  const scenario = radarScenarioSchema.safeParse(params.cenario);
  const previewScenario = scenario.success ? scenario.data : undefined;
  if (params.ofertas === "1") {
    return (
      <>
        <RadarDemoLink destination="home" previewScenario={previewScenario} />
        <RadarSection view="all" scenario={previewScenario} />
      </>
    );
  }
  return (
    <>
      <h1 className="mx-auto w-full max-w-6xl text-headline-lg-mobile md:text-headline-lg">
        Demonstração do Radar
      </h1>
      <Suspense fallback={<p role="status">Carregando vitrine…</p>}>
        <ShowcaseSection searchParams={searchParams} />
      </Suspense>
      <RadarSection
        scenario={previewScenario}
        previewScenario={previewScenario}
      />
    </>
  );
}
