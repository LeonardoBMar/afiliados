import { Suspense } from "react";
import { buildPosition } from "@/features/build/position";
import { detailModelIdSchema } from "@/features/catalog/offer-exit";
import { offerSelectionSchema } from "@/features/catalog/schemas";
import { DesktopPurchase } from "@/features/product-personalization/desktop-purchase";
import { prioritizeSearchOffer, readProduct } from "@/features/product/dal";
import { ProductDetail, ProductNotice } from "@/features/product/detail";
import { formatBrlFromCents } from "@/lib/format-currency";
import { productUrl, returnIdSchema } from "@/lib/product-navigation";
import { CatalogShell } from "../../catalog-shell";
import { BuildChoice } from "../build-choice";
import type { PublishedProduct } from "@/features/product/dal";
import type { PageSearchParams } from "@/lib/page-search-params";
import type { Metadata } from "next";

type Props = {
  params: Promise<{ modelId: string }>;
  searchParams: Promise<PageSearchParams>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { title } = await lookup(props);
  return {
    title,
    description: "Detalhe do catálogo simulado do KuroTech BR.",
    robots: { index: false, follow: false },
  };
}

export default function ProductPage(props: Props) {
  return (
    <CatalogShell>
      <Suspense
        fallback={
          <p role="status" className="min-h-96">
            Carregando produto…
          </p>
        }
      >
        <Content {...props} />
      </Suspense>
    </CatalogShell>
  );
}
async function Content(props: Props) {
  const { product, title, retryHref, scenario, modelId, returnId } =
    await lookup(props);
  return product ? (
    <ProductDetail returnId={returnId} product={product} scenario={scenario}>
      {product.desktop ? (
        <DesktopPurchase
          modelId={modelId}
          revision={product.desktop.facts.revision}
          exact={product.desktop.exact}
          scenario={scenario}
          offers={product.offers}
          choices={product.desktop.choices}
        />
      ) : (
        buildChoice(product, returnId)
      )}
    </ProductDetail>
  ) : (
    <ProductNotice
      modelId={modelId}
      returnId={returnId}
      title={title}
      retryHref={retryHref}
    />
  );
}

function buildChoice(
  { model, offers, searchOffer }: PublishedProduct,
  returnId?: string,
) {
  const kind = "role" in model ? "component" : model.kind;
  if (kind === "desktop") return null;
  const position = buildPosition(
    kind,
    "role" in model ? model.role : undefined,
    "subcategory" in model ? model.subcategory : undefined,
  );
  const options = offers.map(({ offer }) => ({
    id: offer.id,
    store: offer.store,
    seller: offer.directSale ? "Venda direta" : offer.seller,
    price: formatBrlFromCents(offer.pixCents),
  }));
  return (
    <BuildChoice
      returnId={returnId}
      id={model.id}
      name={model.name}
      kind={kind}
      position={position}
      options={options}
      searchOffer={searchOffer}
    />
  );
}
async function lookup({ params, searchParams }: Props) {
  const [{ modelId }, { cenario, retorno, oferta, modeloOferta }] =
    await Promise.all([params, searchParams]);
  const returnId = returnIdSchema.safeParse(retorno).data;
  const result = await readProduct(modelId, cenario);
  if (result.status === "available" || result.status === "no-price")
    return {
      modelId,
      returnId,
      title: result.model.name,
      product: prioritizeSearchOffer(result, oferta, modeloOferta),
      scenario: typeof cenario === "string" ? cenario : undefined,
    };
  if (result.status === "unavailable" || result.status === "invalid-response")
    return {
      title: "Não foi possível carregar o produto",
      modelId,
      returnId,
      retryHref: productUrl(modelId, undefined, returnId, {
        selection: offerSelectionSchema.safeParse(oferta).data,
        modelId: detailModelIdSchema.safeParse(modeloOferta).data,
      }),
    };
  return { modelId, returnId, title: "Produto não encontrado" };
}
