import { connection } from "next/server";
import { Suspense } from "react";
import { CompareProducts } from "@/features/search/compare-products";
import { readResults } from "@/features/search/dal";
import { OfferPanel } from "@/features/search/offer-panel";
import { PeripheralShowcase } from "@/features/search/peripheral-showcase";
import { FreeSelection } from "../busca/selection";
import { CatalogShell } from "../catalog-shell";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Periféricos",
  robots: { index: false, follow: false },
};

export default function PeripheralPage() {
  return (
    <CatalogShell search>
      <div className="grid gap-3 pt-6">
        <p className="font-mono text-mono-xs tracking-widest text-on-surface-variant">
          VITRINE DE ESTÚDIO • SIMULAÇÃO
        </p>
        <h1 className="text-headline-lg-mobile md:text-headline-lg">
          Periféricos competitivos
        </h1>
      </div>
      <Suspense fallback={<p role="status">Carregando periféricos…</p>}>
        <Showcase />
      </Suspense>
    </CatalogShell>
  );
}

async function Showcase() {
  await connection();
  const result = await readResults("", undefined, {
    facets: { tipo: ["peripheral", "accessory"] },
  }).catch(() => null);
  if (!result)
    return (
      <p role="alert">
        Não foi possível consultar os periféricos.{" "}
        <a className="underline" href="/perifericos">
          Tentar novamente
        </a>
      </p>
    );
  if (!result.items.length)
    return <p role="status">Nenhum periférico ou acessório disponível.</p>;
  return (
    <FreeSelection>
      <OfferPanel>
        <CompareProducts
          query=""
          filters={result.filters}
          available={result.items}
        >
          <PeripheralShowcase items={result.items} />
        </CompareProducts>
      </OfferPanel>
    </FreeSelection>
  );
}
