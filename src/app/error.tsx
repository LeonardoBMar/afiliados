"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

type ErrorBoundaryProps = {
  error: unknown;
  retry: () => void;
};
export default function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    if (error instanceof Error && "digest" in error) {
      console.error("Falha de renderização", error.digest);
    } else if (error instanceof Error) {
      console.error("Falha de renderização", error.name);
    }
  }, [error]);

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
