import type { Metadata } from "next";
import { Suspense } from "react";
import { Header } from "@/features/navigation/header";
import { ShowcaseSection } from "@/features/showcase/showcase-section";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <Header />
      <main className="mx-auto my-auto grid w-full gap-section px-gutter-md py-section text-center">
        <h1 className="mx-auto max-w-3xl text-display-lg-mobile md:text-display-lg">
          Escolha as peças do seu primeiro PC gamer
        </h1>
        <Suspense fallback={<p className="min-h-72">Carregando vitrine…</p>}>
          <ShowcaseSection searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
