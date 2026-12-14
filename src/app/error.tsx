"use client";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <main className="m-auto space-y-4 p-6 text-center">
      <h1 className="text-headline-md">Erro ao carregar a página</h1>
      <p role="status" className="text-on-surface-variant">
        Tente novamente em instantes.
      </p>
      <Button onClick={() => retry()}>Tentar novamente</Button>
    </main>
  );
}
