import { Header } from "@/features/navigation/header";
import { SelectionStart } from "@/features/search/selection-start";
import { BuildDemoProducts } from "./products";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Minha Build · Demonstração",
  robots: { index: false, follow: false },
};

export default function BuildDemoPage() {
  return (
    <>
      <Header
        home={false}
        destinations={[{ href: "/modo-guiado", name: "Modo Guiado" }]}
      />
      <main
        id="conteudo"
        className="mx-auto w-full max-w-7xl space-y-gutter-lg px-gutter-md py-section sm:px-page-margin"
      >
        <h1 className="text-display-lg-mobile">
          Minha Build em desenvolvimento
        </h1>
        <p>Peças e ofertas de demonstração.</p>
        <BuildDemoProducts />
        <SelectionStart />
      </main>
    </>
  );
}
