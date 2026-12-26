import { Suspense } from "react";
import { SkipLink } from "@/components/skip-link";
import { FullFooter } from "@/features/footer/footer";
import { Header } from "@/features/navigation/header";
import type { ReactNode } from "react";
const destinations = [
  { name: "Modo Guiado", href: "/modo-guiado" },
  { name: "Modo Bancada", href: "/bancada" },
  { name: "Radar de Ofertas", href: "/#radar-titulo" },
  { name: "Como funciona", href: "/como-funciona" },
];
type CatalogShellProps = { children: ReactNode; search?: boolean };
export function CatalogShell({ children, search }: CatalogShellProps) {
  return (
    <>
      <SkipLink />
      <Header home={false} destinations={destinations} />
      <main
        id="conteudo"
        data-search={search}
        className={`mx-auto w-full max-w-7xl flex-1 px-gutter-md pt-8 pb-20 sm:px-page-margin ${search ? "2xl:max-w-360" : ""}`}
      >
        {children}
      </main>
      <Suspense fallback={null}>
        <FullFooter />
      </Suspense>
    </>
  );
}
