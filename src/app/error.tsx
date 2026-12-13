"use client";

import { Button } from "@/components/ui/button";

export default function ErrorBoundary({ retry }: { retry: () => void }) {
  return (
    <main className="m-auto space-y-4 p-6 text-center">
      <h1 role="alert">Não foi possível carregar esta página.</h1>
      <Button onClick={retry}>Tentar novamente</Button>
    </main>
  );
}
