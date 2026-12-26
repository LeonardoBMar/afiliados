import { Suspense } from "react";
import { SkipLink } from "@/components/skip-link";
import { CompactFooter } from "@/features/footer/footer";
import { Header } from "@/features/navigation/header";
import { Bench } from "./bench";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Bancada",
  robots: { index: false, follow: false },
};
const destinations = [
  { name: "Modo Guiado", href: "/modo-guiado" },
  { name: "Modo Bancada", href: "/bancada", current: "page" },
  { name: "Radar de Ofertas", href: "/#radar-titulo" },
] as const;
export default function WorkbenchPage() {
  return (
    <>
      <SkipLink />
      <Header home={false} destinations={destinations} />
      <main
        id="conteudo"
        className="mx-auto w-full max-w-376 flex-1 px-gutter-md pt-8 pb-16 sm:px-page-margin"
      >
        <h1 className="sr-only">Bancada</h1>
        <Bench />
      </main>
      <div className="pb-24 md:pb-0">
        <Suspense fallback={null}>
          <CompactFooter />
        </Suspense>
      </div>
    </>
  );
}
