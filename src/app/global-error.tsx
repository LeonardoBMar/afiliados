"use client";

import ErrorBoundary from "./error";
import "@/styles/globals.css";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="flex min-h-full flex-col bg-surface text-on-surface">
        <title>Erro ao carregar a p�gina | KuroTech BR</title>
        <ErrorBoundary retry={retry} />
      </body>
    </html>
  );
}
