import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";

export function HomeHero({
  heading: Heading = "h1",
  children,
}: {
  heading?: "h1" | "h3";
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-gutter-lg text-center">
      <Heading className="text-display-lg-mobile md:text-display-lg">
        Escolha as peças do seu primeiro PC gamer
      </Heading>
      <div className="space-y-gutter-sm text-on-surface-variant">
        <p className="text-body-lg text-balance">
          Informe o jogo e seu orçamento para encontrar uma configuração de
          torre para jogar em 1080p
        </p>
        <p className="text-body-md text-balance">
          O orçamento cobre só as peças da torre, sem monitor, outros
          periféricos, montagem, sistema operacional ou frete.
        </p>
      </div>
      {children ?? (
        <a
          href="#vitrine-titulo"
          className="inline-flex min-h-12 items-center justify-center gap-gutter-sm rounded-control bg-primary px-gutter-lg text-label-lg text-on-primary hover:bg-primary-hover motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
        >
          Explorar por jogo <ArrowDown size={18} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
