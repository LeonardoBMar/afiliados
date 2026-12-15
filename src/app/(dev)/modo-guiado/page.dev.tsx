import type { Metadata } from "next";
import { CompactFooter } from "@/features/footer/footer";
import { GuidedSetup } from "@/features/guided-setup/guided-setup";
import { Header } from "@/features/navigation/header";
import type { NavigationLink } from "@/features/navigation/navigation-link";

const destinations = [
  { href: "/modo-guiado", name: "Modo Guiado", current: "page" },
  { href: "/#radar-titulo", name: "Radar de Ofertas" },
  { href: "/como-funciona", name: "Como funciona" },
] satisfies readonly NavigationLink[];

export const metadata: Metadata = {
  title: "Modo Guiado",
  description: "Planeje seu PC gamer para jogar em 1080p com o Modo Guiado.",
  robots: { index: false, follow: false },
};

export default function GuidedSetupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only rounded-control bg-primary text-on-primary focus-visible:not-sr-only focus-visible:fixed focus-visible:top-4 focus-visible:left-4 focus-visible:z-30 focus-visible:p-4"
      >
        Ir para o conteúdo
      </a>
      <Header home={false} destinations={destinations} />
      <GuidedSetup searchParams={searchParams} />
      <CompactFooter />
    </>
  );
}
