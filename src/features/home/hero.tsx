import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

type HomeHeroProps = {
  heading?: "h1" | "h3";
  search?: ReactNode;
  children?: ReactNode;
  guidedAvailable?: boolean;
};
export function HomeHero({
  heading: Heading = "h1",
  children,
  search,
  guidedAvailable = false,
}: HomeHeroProps) {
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
      {search}{" "}
      {children ?? (
        <div className="flex flex-wrap justify-center gap-gutter-sm">
          {guidedAvailable && (
            <Link
              href="/modo-guiado"
              className="inline-flex min-h-12 items-center justify-center gap-gutter-sm rounded-control bg-primary px-gutter-lg text-label-lg text-on-primary hover:bg-primary-hover motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
            >
              Montar meu PC <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
          <a
            href="#vitrine-titulo"
            data-secondary={guidedAvailable || undefined}
            className="inline-flex min-h-12 items-center justify-center gap-gutter-sm rounded-control bg-primary px-gutter-lg text-label-lg text-on-primary hover:bg-primary-hover data-secondary:bg-secondary data-secondary:text-on-secondary data-secondary:hover:bg-surface-container-high motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
          >
            Explorar por jogo <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
      )}
    </div>
  );
}
