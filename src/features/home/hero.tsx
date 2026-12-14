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
        <p className="mx-auto max-w-lg text-body-lg text-balance">
          Informe o jogo e seu orçamento para encontrar uma configuração de
          torre para jogar em 1080p
        </p>
        <p className="mx-auto max-w-xl text-body-md text-balance">
          O orçamento cobre só as peças da torre, sem monitor, outros
          periféricos, montagem, sistema operacional ou frete.
        </p>
      </div>
      {children}
    </div>
  );
}
