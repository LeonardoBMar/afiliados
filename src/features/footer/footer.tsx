import { connection } from "next/server";
import { Suspense } from "react";
import { Brand } from "@/features/appearance/brand";
import { formatBrasiliaYear } from "@/lib/format-date";
import { FooterLink } from "./footer-link";
import { HomeSectionLink } from "./home-section-link";
const initialYear = formatBrasiliaYear(new Date());
const footerSurfaceClasses =
  "border-t border-outline-variant bg-secondary text-on-secondary";
const layoutClasses = {
  regular: "space-y-gutter-sm lg:col-span-2",
  wide: "space-y-gutter-sm lg:col-span-3",
};
const linkGroups = [
  {
    title: "Plataforma",
    layout: "regular",
    links: [
      ["/", "Página inicial"],
      ["#radar-titulo", "Radar de Ofertas"],
      ["#vitrine-titulo", "Explorar por jogo"],
    ],
  },
  {
    title: "Transparência",
    layout: "regular",
    links: [
      ["/como-funciona#como-escolhemos", "Como escolhemos"],
      ["/como-funciona#precos", "Como comparamos preços"],
      ["/transparencia#afiliados", "Links de afiliados"],
      ["/transparencia#lojas-monitoradas", "Lojas monitoradas"],
    ],
  },
  {
    title: "Institucional",
    layout: "wide",
    links: [
      ["/sobre", "Sobre nós"],
      ["/privacidade", "Privacidade"],
      ["/termos", "Termos de uso"],
    ],
  },
] as const;
type FullFooterProps = {
  heading?: "h2" | "h4";
};
type CompactFooterProps = {
  privacyHref?: string;
  transparencyHref?: string;
};
export function FullFooter({ heading: Heading = "h2" }: FullFooterProps = {}) {
  return (
    <footer className={footerSurfaceClasses}>
      <div className="mx-auto w-full max-w-7xl space-y-gutter-xl px-gutter-md py-12 sm:px-page-margin">
        <div className="grid grid-cols-1 gap-gutter-xl sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-gutter-md lg:col-span-5">
            <div className="text-title-md">
              <Brand />
            </div>
            <p className="max-w-xs text-on-surface-variant">
              Escolha as peças do seu PC gamer, compare preços e monte com
              confiança.
            </p>
          </div>
          {linkGroups.map(({ title, layout, links }) => (
            <div className={layoutClasses[layout]} key={title}>
              <Heading className="text-label-md font-semibold">{title}</Heading>
              <ul className="space-y-gutter-xs">
                {links.map(([href, label]) => (
                  <li key={href}>
                    {isHomeSection(href) ? (
                      <HomeSectionLink fragment={href}>{label}</HomeSectionLink>
                    ) : (
                      <FooterLink href={href}>{label}</FooterLink>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="space-y-gutter-sm border-l-2 border-outline pl-gutter-md">
          <Heading
            id="transparencia-comercial"
            tabIndex={-1}
            className="w-fit scroll-mt-28 rounded-sm text-label-md font-semibold"
          >
            Transparência comercial
          </Heading>
          <p className="max-w-3xl text-on-surface-variant">
            O KuroTech BR pode receber comissão por compras realizadas através
            de links de afiliados. A comissão não influencia a ordem das ofertas
            nem nossas recomendações.
          </p>
          <p className="text-on-surface-variant">
            A compra é concluída no site da loja.
          </p>
        </div>
        <div className="flex flex-wrap justify-between gap-x-gutter-xl gap-y-gutter-sm border-t border-outline-variant pt-gutter-lg font-mono text-label-md text-on-surface-variant">
          <Copyright />
          <p>Preços em R$ · PIX à vista</p>
          <p>Preços conferidos manualmente</p>
        </div>
      </div>
    </footer>
  );
}
export function CompactFooter({
  privacyHref = "/privacidade",
  transparencyHref = "/transparencia",
}: CompactFooterProps = {}) {
  return (
    <footer className={footerSurfaceClasses}>
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-gutter-xl gap-y-gutter-md px-gutter-md py-gutter-lg sm:px-page-margin">
        <div className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm">
          <div className="text-title-md">
            <Brand />
          </div>
          <div className="font-mono text-label-md text-on-surface-variant">
            <Copyright />
          </div>
        </div>
        <nav
          aria-label="Informações do rodapé"
          className="flex flex-wrap gap-x-gutter-lg gap-y-gutter-xs"
        >
          <FooterLink documentNavigation href={privacyHref}>
            Privacidade
          </FooterLink>
          <FooterLink documentNavigation href={transparencyHref}>
            Transparência comercial
          </FooterLink>
        </nav>
      </div>
    </footer>
  );
}
async function CurrentYear() {
  await connection();
  return formatBrasiliaYear(new Date());
}
function Copyright() {
  return (
    <p>
      ©{" "}
      <Suspense fallback={initialYear}>
        <CurrentYear />
      </Suspense>{" "}
      KuroTech BR
    </p>
  );
}
function isHomeSection(href: string): href is `#${string}` {
  return href.startsWith("#");
}
