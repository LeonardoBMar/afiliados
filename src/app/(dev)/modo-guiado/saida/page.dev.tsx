import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Saída simulada",
  robots: { index: false, follow: false },
};

export default function SimulatedExitPage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-gutter-md p-gutter-lg">
      <p className="text-label-md text-info">KuroTech BR · Modo Guiado</p>
      <h1 className="text-headline-md">Saída simulada</h1>
      <p>
        Conferimos as ofertas da sua configuração. Esta demonstração termina
        aqui, sem visitar uma loja real.
      </p>
      <p className="text-body-sm text-on-surface-variant">
        Feche esta aba para voltar à comparação.
      </p>
    </main>
  );
}
