type SimulatedExitProps = { origin: string; message: string };
export function SimulatedExit({ origin, message }: SimulatedExitProps) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-gutter-md p-gutter-lg">
      <p className="text-label-md text-info">KuroTech BR · {origin}</p>
      <h1 className="text-headline-md">Saída simulada</h1>
      <p>
        {message} Esta demonstração termina aqui, sem visitar uma loja real.
      </p>
      <p className="text-body-sm text-on-surface-variant">
        Feche esta aba para voltar à comparação.
      </p>
    </main>
  );
}
