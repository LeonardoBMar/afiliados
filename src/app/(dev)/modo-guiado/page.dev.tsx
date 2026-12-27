import { SkipLink } from "@/components/skip-link";
import { CompactFooter } from "@/features/footer/footer";
import { PersonalizationProvider } from "@/features/guided-personalization/personalization";
import { GuidedSetup } from "@/features/guided-setup/guided-setup";
import { Header } from "@/features/navigation/header";
import { env } from "@/lib/env/server";
import type { NavigationLink } from "@/features/navigation/navigation-link";
import type { PageSearchParams } from "@/lib/page-search-params";
import type { Metadata } from "next";

const destinations = [
  { href: "/modo-guiado", name: "Modo Guiado", current: "page" },
  { href: "/bancada", name: "Modo Bancada" },
  { href: "/#radar-titulo", name: "Radar de Ofertas" },
  { href: "/como-funciona", name: "Como funciona" },
] satisfies readonly NavigationLink[];

const canonical = new URL("/modo-guiado", env.SITE_URL);
const title = "Monte seu PC por Perfil de Uso e Orçamento | KuroTech BR";
const description =
  "Escolha como vai usar o PC e informe seu orçamento para descobrir uma configuração, entender cada componente e comparar ofertas nas lojas.";
const image = {
  url: new URL("/modo-guiado/compartilhamento", canonical),
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Monte seu PC com o KuroTech BR. Torre sob iluminação de estúdio.",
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

type GuidedSetupPageProps = {
  searchParams: Promise<PageSearchParams>;
};
export default function GuidedSetupPage({
  searchParams,
}: GuidedSetupPageProps) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(identity).replace(/</g, "\\u003c"),
        }}
      />
      <SkipLink />
      <Header home={false} destinations={destinations} />
      <PersonalizationProvider>
        <GuidedSetup searchParams={searchParams} />
      </PersonalizationProvider>
      <CompactFooter />
    </>
  );
}
