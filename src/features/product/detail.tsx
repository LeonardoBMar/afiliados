import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DesktopOffers } from "./desktop-offers";
import { ExitScope } from "./exit-scope";
import { Gallery } from "./gallery";
import { Offers } from "./offers";
import { ProductReturn } from "./product-return";
import { productCategory } from "./specification-rows";
import { ProductSpecifications } from "./specifications";
import { Variants } from "./variants";
import type { PublishedProduct } from "./dal";
import type { ReactNode } from "react";
type ProductDetailProps = {
  children?: ReactNode;
  product: PublishedProduct;
  scenario?: string;
  returnId?: string;
};
type ProductNoticeProps = {
  title: string;
  modelId: string;
  returnId?: string;
  retryHref?: string;
};

export function ProductNotice({
  title,
  retryHref,
  modelId,
  returnId,
}: ProductNoticeProps) {
  return (
    <>
      <Navigation models={retryHref ? null : [modelId]} returnId={returnId} />
      <Card className="mx-auto my-12 max-w-xl items-start">
        <h1 className="text-headline-md">{title}</h1>
        <p className="text-on-surface-variant">
          {retryHref
            ? "O catálogo está indisponível no momento. Tente consultar este produto de novo."
            : "Confira o endereço ou use a busca para encontrar outro produto."}
        </p>
        {retryHref && (
          <Link
            className="inline-flex min-h-11 items-center rounded-control bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-hover"
            href={retryHref}
          >
            Tentar novamente
          </Link>
        )}
      </Card>
    </>
  );
}

export function ProductDetail({
  product,
  scenario,
  returnId,
  children,
}: ProductDetailProps) {
  const { model } = product;
  const category = productCategory(model);
  const variants = (
    <Variants product={product} scenario={scenario} returnId={returnId} />
  );
  return (
    <>
      <Navigation
        returnId={returnId}
        models={[model.id, ...product.variants.map((item) => item.id)]}
      />
      <article className="grid min-w-0 items-start gap-gutter-lg wrap-anywhere md:grid-cols-2 lg:gap-12">
        <Gallery key={model.id} images={product.images} name={model.name} />
        <div className="grid min-w-0 gap-6 lg:pt-4">
          <div className="grid gap-3">
            <p className="font-mono text-mono-sm text-on-surface-variant">
              {[model.brand, category].filter(Boolean).join(" • ")}
            </p>
            <h1 className="text-headline-lg-mobile text-balance sm:text-headline-lg">
              {model.name}
            </h1>
          </div>
          {product.desktop ? (
            <>
              {variants}
              {product.variants.length > 1 && (
                <p className="text-body-sm text-on-surface-variant">
                  Se a loja não mantiver a versão selecionada, escolha{" "}
                  {model.name} e confira a revisão{" "}
                  {product.desktop.facts.revision} antes da compra.
                </p>
              )}
              <DesktopOffers
                key={JSON.stringify([
                  model.id,
                  scenario,
                  product.desktop.facts.revision,
                ])}
                offers={product.offers}
                choices={product.desktop.choices}
              />
            </>
          ) : (
            <ExitScope
              key={JSON.stringify([model.id, scenario])}
              modelId={model.id}
              returnId={returnId}
              scenario={scenario}
            >
              {variants}
              <Offers product={product} />
              {children}
            </ExitScope>
          )}
          <ProductSpecifications
            model={model}
            desktop={product.desktop?.facts}
          />
        </div>
      </article>
    </>
  );
}
function Navigation({
  returnId,
  models,
}: {
  returnId?: string;
  models: string[] | null;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-label-md text-on-surface-variant">
      <ProductReturn returnId={returnId} models={models} />
      <span>Catálogo simulado</span>
    </div>
  );
}
