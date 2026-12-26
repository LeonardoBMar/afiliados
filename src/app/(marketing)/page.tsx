import { HomeSearch } from "@/app/build-development-provider";
import { SkipLink } from "@/components/skip-link";
import { HomeCuration } from "@/features/home/curation";
import { HomeHero } from "@/features/home/hero";
import { MountingModes } from "@/features/home/mounting-modes";
import { Header } from "@/features/navigation/header";
import { RadarSection } from "@/features/radar/radar-section";
import { ShowcaseSection } from "@/features/showcase/showcase-section";
import { env, isDevelopment } from "@/lib/env/server";
import type { Metadata } from "next";

const siteName = "KuroTech BR";
const homeUrl = new URL("/", env.SITE_URL);
const title = `Monte seu PC Gamer e Compare Preços | ${siteName}`;
const description =
  "Escolha as peças do seu primeiro PC gamer, encontre configurações para CS2 e Valorant em 1080p e compare preços em lojas brasileiras.";
const organizationId = new URL("#organizacao", homeUrl).href;

const siteIdentity = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": new URL("#site", homeUrl).href,
      name: siteName,
      url: homeUrl.href,
      inLanguage: "pt-BR",
      publisher: { "@id": organizationId },
    },
    {
      "@type": "Organization",
      "@id": organizationId,
      name: siteName,
      url: homeUrl.href,
    },
  ],
};

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: homeUrl },
  robots: isDevelopment ? { index: false, follow: false } : undefined,
  openGraph: {
    type: "website",
    siteName,
    locale: "pt_BR",
    url: homeUrl,
    title,
    description,
    images: [
      {
        url: new URL("/imagens/compartilhamento-home.jpg", homeUrl),
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "KuroTech BR com uma torre gamer sob iluminação de estúdio",
      },
    ],
  },
  twitter: { card: "summary_large_image" },
};

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(siteIdentity).replace(/</g, "\\u003c"),
        }}
      />
      <SkipLink />
      <Header guidedAvailable={isDevelopment} benchAvailable={isDevelopment} />
      <main
        id="conteudo"
        data-home
        tabIndex={-1}
        className="mx-auto grid w-full max-w-7xl flex-1 scroll-mt-24 content-start gap-section px-gutter-md py-section sm:px-page-margin"
      >
        <HomeHero
          search={isDevelopment ? <HomeSearch /> : undefined}
          guidedAvailable={isDevelopment}
        />
        <MountingModes
          guidedAvailable={isDevelopment}
          benchAvailable={isDevelopment}
        />
        <ShowcaseSection
          searchParams={searchParams}
          guidedAvailable={isDevelopment}
        />
        <RadarSection />
        <HomeCuration />
      </main>
    </>
  );
}
