import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { Brand } from "@/features/appearance/brand";
import { HomeSectionLink } from "./home-section-link";

const calendarYear = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
});
const initialYear = calendarYear.format(new Date());

async function CurrentYear() {
  await connection();
  return calendarYear.format(new Date());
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

const footerSurfaceClasses =
  "border-t border-outline-variant bg-secondary text-on-secondary";
const footerLinkClasses =
  "inline-flex min-h-6 items-center rounded-sm text-on-surface-variant underline decoration-outline-control underline-offset-4 transition-colors duration-state-change ease-ui hover:text-on-surface hover:decoration-current motion-reduce:transition-none";

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  // A navegação nativa por fragmento também move o foco para o destino.
  return (
    <a href={href} className={footerLinkClasses}>
      {children}
    </a>
  );
}

export function FullFooter({
  heading: Heading = "h2",
}: {
  heading?: "h2" | "h4";
} = {}) {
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
          <div className="space-y-gutter-sm lg:col-span-2">
            <Heading className="text-label-md font-semibold">
              Plataforma
            </Heading>
            <ul className="space-y-gutter-xs">
              <li>
                <FooterLink href="/">Página inicial</FooterLink>
              </li>
              <li>
                <HomeSectionLink
                  fragment="#radar-titulo"
                  className={footerLinkClasses}
                >
                  Radar de Ofertas
                </HomeSectionLink>
              </li>
              <li>
                <HomeSectionLink
                  fragment="#vitrine-titulo"
                  className={footerLinkClasses}
                >
                  Explorar por jogo
                </HomeSectionLink>
              </li>
            </ul>
          </div>
          <div className="space-y-gutter-sm lg:col-span-2">
            <Heading className="text-label-md font-semibold">
              Transparência
            </Heading>
            <ul className="space-y-gutter-xs">
              <li>
                <FooterLink href="/como-funciona#como-escolhemos">
                  Como escolhemos
                </FooterLink>
              </li>
              <li>
                <FooterLink href="/como-funciona#precos">
                  Como comparamos preços
                </FooterLink>
              </li>
              <li>
                <FooterLink href="/transparencia#afiliados">
                  Links de afiliados
                </FooterLink>
              </li>
              <li>
                <FooterLink href="/transparencia#lojas-monitoradas">
                  Lojas monitoradas
                </FooterLink>
              </li>
            </ul>
          </div>
          <div className="space-y-gutter-sm lg:col-span-3">
            <Heading className="text-label-md font-semibold">
              Institucional
            </Heading>
            <ul className="space-y-gutter-xs">
              <li>
                <FooterLink href="/sobre">Sobre nós</FooterLink>
              </li>
              <li>
                <FooterLink href="/privacidade">Privacidade</FooterLink>
              </li>
              <li>
                <FooterLink href="/termos">Termos de uso</FooterLink>
              </li>
            </ul>
          </div>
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
}: {
  privacyHref?: string;
  transparencyHref?: string;
} = {}) {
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
          <FooterLink href={privacyHref}>Privacidade</FooterLink>
          <FooterLink href={transparencyHref}>
            Transparência comercial
          </FooterLink>
        </nav>
      </div>
    </footer>
  );
}
