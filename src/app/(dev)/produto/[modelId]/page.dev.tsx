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
  const { result } = await lookup(props);
  const title =
    "model" in result ? result.model.name : noticeTitle(result.status);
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
  const { modelId, result } = await lookup(props);
  if ("model" in result) return <ProductDetail product={result} />;
  const retry =
    result.status === "unavailable" || result.status === "invalid-response";
  return (
    <ProductNotice
      title={noticeTitle(result.status)}
      retryHref={retry ? `/produto/${encodeURIComponent(modelId)}` : undefined}
    />
  );
}

async function lookup({ params, searchParams }: Props) {
  const [{ modelId }, { cenario }] = await Promise.all([params, searchParams]);
  return { modelId, result: await readProduct(modelId, cenario) };
}

function noticeTitle(status: string) {
  return status === "invalid-input" || status === "not-found"
    ? "Produto não encontrado"
    : "Não foi possível carregar o produto";
}
