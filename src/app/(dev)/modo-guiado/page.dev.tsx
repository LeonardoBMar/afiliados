import { env } from "@/lib/env/server";
import type { Metadata } from "next";
import { CompactFooter } from "@/features/footer/footer";
import { GuidedSetup } from "@/features/guided-setup/guided-setup";
import { HeaderBuildPreview } from "@/features/design-system/header-build-preview";
import { developmentBuildCounts } from "@/server/build/development-fixtures";
import { Header } from "@/features/navigation/header";
import type { NavigationLink } from "@/features/navigation/navigation-link";

const destinations = [
  { href: "/modo-guiado", name: "Modo Guiado", current: "page" },
  { href: "/#radar-titulo", name: "Radar de Ofertas" },
  { href: "/como-funciona", name: "Como funciona" },
] satisfies readonly NavigationLink[];

const canonical = new URL("/modo-guiado", env.SITE_URL);
const title = "Monte seu PC Gamer por Jogo e Orçamento | KuroTech BR";
const description =
  "Escolha seu jogo e orçamento para descobrir uma configuração de PC gamer em 1080p, entender cada componente e comparar ofertas nas lojas.";
const image = {
  url: new URL("/modo-guiado/compartilhamento", canonical),
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Monte seu PC Gamer com o KuroTech BR. Torre sob iluminação de estúdio. Escolha o jogo. Defina o orçamento.",
};
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical },
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: "KuroTech BR",
    locale: "pt_BR",
    url: canonical,
    title,
    description,
    images: [image],
  },
  twitter: { card: "summary_large_image", title, description, images: [image] },
};
const identity = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  url: canonical.href,
  inLanguage: "pt-BR",
  isPartOf: { "@id": new URL("/#site", canonical).href },
  publisher: { "@id": new URL("/#organizacao", canonical).href },
};

export default async function GuidedSetupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(identity).replace(/</g, "\\u003c"),
        }}
      />
      <a
        href="#conteudo"
        className="sr-only rounded-control bg-primary text-on-primary focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-30 focus-visible:p-4"
      >
        Ir para o conteúdo
      </a>
      <HeaderBuildPreview counts={(await developmentBuildCounts()).slice(0, 1)}>
        <Header home={false} destinations={destinations} />
      </HeaderBuildPreview>
      <GuidedSetup searchParams={searchParams} />
      <CompactFooter />
    </>
  );
}
