import { Suspense } from "react";
import { readProduct } from "@/features/product/dal";
import { ProductDetail, ProductNotice } from "@/features/product/detail";
import { CatalogShell } from "../../catalog-shell";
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
  const { product, title, retryHref, scenario } = await lookup(props);
  return product ? (
    <ProductDetail product={product} scenario={scenario} />
  ) : (
    <ProductNotice title={title} retryHref={retryHref} />
  );
}

async function lookup({ params, searchParams }: Props) {
  const [{ modelId }, { cenario }] = await Promise.all([params, searchParams]);
  const result = await readProduct(modelId, cenario);
  if (result.status === "available" || result.status === "no-price")
    return {
      title: result.model.name,
      product: result,
      scenario: typeof cenario === "string" ? cenario : undefined,
    };
  if (result.status === "unavailable" || result.status === "invalid-response")
    return {
      title: "Não foi possível carregar o produto",
      retryHref: `/produto/${encodeURIComponent(modelId)}`,
    };
  return { title: "Produto não encontrado" };
}
