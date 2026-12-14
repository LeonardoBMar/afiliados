import type { Metadata } from "next";
import { Suspense } from "react";
import { HomeCuration } from "@/features/home/curation";
import { HomeHero } from "@/features/home/hero";
import { MountingModes } from "@/features/home/mounting-modes";
import { Header } from "@/features/navigation/header";
import { RadarSection } from "@/features/radar/radar-section";
import { ShowcaseSection } from "@/features/showcase/showcase-section";
import { ShowcaseSkeleton } from "@/features/showcase/showcase-skeleton";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only rounded-control bg-primary text-on-primary focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-30 focus-visible:p-4"
      >
        Ir para o conteúdo
      </a>
      <Header />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto grid w-full max-w-7xl flex-1 scroll-mt-24 content-start gap-section px-gutter-md py-section sm:px-page-margin"
      >
        <HomeHero />
        <MountingModes />
        <Suspense fallback={<ShowcaseSkeleton initial />}>
          <ShowcaseSection searchParams={searchParams} />
        </Suspense>
        <RadarSection />
        <HomeCuration />
      </main>
    </>
  );
}
