"use client";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <main className="m-auto space-y-4 p-gutter-lg text-center">
      <div role="alert" className="space-y-4">
        <h1 className="text-headline-md">Erro ao carregar a página</h1>
        <p className="text-on-surface-variant">Tente novamente em instantes.</p>
      </div>
      <Button onClick={() => retry()}>Tentar novamente</Button>
    </main>
  );
}
