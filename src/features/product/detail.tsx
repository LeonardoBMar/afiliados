import { ArrowLeft, ImageOff, ShoppingBag } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { categoryLabels } from "@/features/catalog/category-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { PublishedProduct } from "./dal";

type ProductDetailProps = { product: PublishedProduct };
type ProductNoticeProps = { title: string; retryHref?: string };

export function ProductNotice({ title, retryHref }: ProductNoticeProps) {
  return (
    <>
      <Navigation />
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

export function ProductDetail({ product }: ProductDetailProps) {
  const { model } = product;
  const key = "role" in model ? model.role : model.category;
  const category = categoryLabels[key] ?? "Produto";
  const facts = [
    ["Categoria", category],
    ["Marca", model.brand],
    [
      "Revisão",
      "hardwareRevision" in model ? model.hardwareRevision : undefined,
    ],
  ] as const;
  return (
    <>
      <Navigation />
      <article className="grid min-w-0 items-start gap-gutter-lg wrap-anywhere md:grid-cols-2 lg:gap-12">
        <Gallery product={product} />
        <div className="grid min-w-0 gap-6 lg:pt-4">
          <div className="grid gap-3">
            <p className="font-mono text-mono-sm text-on-surface-variant">
              {[model.brand, category].filter(Boolean).join(" • ")}
            </p>
            <h1 className="text-headline-lg-mobile text-balance sm:text-headline-lg">
              {model.name}
            </h1>
          </div>
          <Offers product={product} />
          <section aria-labelledby="ficha" className="grid gap-4">
            <h2 id="ficha" className="text-title-md">
              Ficha técnica
            </h2>
            <dl className="divide-y divide-outline-variant text-body-sm">
              {facts.map(
                ([label, value]) =>
                  value && (
                    <div
                      key={label}
                      className="flex flex-wrap justify-between gap-2 py-3"
                    >
                      <dt className="text-on-surface-variant">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ),
              )}
            </dl>
            {"specifications" in model && model.specifications && (
              <p>{model.specifications.summary}</p>
            )}
          </section>
        </div>
      </article>
    </>
  );
}
function Navigation() {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-label-md text-on-surface-variant">
      <Link
        href="/busca"
        className="inline-flex min-h-11 items-center gap-2 hover:text-on-surface hover:underline"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Ir para a busca
      </Link>
      <span>Catálogo simulado</span>
    </div>
  );
}

function Gallery({ product }: ProductDetailProps) {
  const image = product.images[0];
  return (
    <section aria-label="Galeria" className="grid min-w-0 gap-3">
      <Card>
        <div className="grid aspect-square place-items-center rounded-md border border-outline-variant bg-surface p-2">
          {image ? (
            <Image
              src={image.src}
              alt={
                image.kind === "illustration"
                  ? "Ilustração da categoria"
                  : product.model.name
              }
              width={600}
              height={600}
              sizes="(min-width: 1280px) 560px, (min-width: 768px) 45vw, 90vw"
              preload
              className="aspect-square w-full rounded-sm object-contain"
            />
          ) : (
            <p className="grid justify-items-center gap-3 text-body-sm text-on-surface-variant">
              <ImageOff size={42} strokeWidth={1} aria-hidden="true" />
              Imagem indisponível
            </p>
          )}
        </div>
      </Card>
      {image && (
        <p className="text-center text-label-sm text-on-surface-variant">
          {image.kind === "illustration"
            ? "Imagem ilustrativa"
            : "Foto do produto"}{" "}
          · {image.source}
        </p>
      )}
    </section>
  );
}
function Offers({ product }: ProductDetailProps) {
  const best = product.offers[0]?.offer;
  return (
    <section aria-labelledby="ofertas">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            className="inline-flex items-center gap-2 text-title-md"
            id="ofertas"
          >
            <ShoppingBag size={18} aria-hidden="true" />
            Ofertas
          </h2>
          {best && (
            <span className="inline-flex items-center gap-2 rounded-full bg-success-container px-3 py-1 font-mono text-mono-xs text-on-success-container">
              <span className="size-1.5 rounded-full bg-current" />
              Em estoque
            </span>
          )}
        </div>
        {best ? (
          <div className="grid gap-1 border-t border-outline-variant pt-5">
            <p className="text-body-sm text-on-surface-variant">A partir de</p>
            <p className="font-mono text-mono-lg tabular-nums">
              {formatBrlFromCents(best.pixCents)}{" "}
              <span className="font-sans text-label-md">no PIX</span>
            </p>
            <p className="text-body-sm text-on-surface-variant">
              {best.store}
              {!best.directSale && ` · Vendido por ${best.seller}`}
            </p>
          </div>
        ) : (
          <p className="text-on-surface-variant">Sem oferta disponível</p>
        )}
      </Card>
    </section>
  );
}
