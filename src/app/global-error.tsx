"use client";
import ErrorBoundary from "./error";
import type { ComponentProps } from "react";
import "@/styles/globals.css";

export default function GlobalError(
  props: ComponentProps<typeof ErrorBoundary>,
) {
  return (
    <html lang="pt-BR" className="h-full">
      <body className="flex min-h-full flex-col bg-surface text-on-surface">
        <title>Erro ao carregar a página | KuroTech BR</title>
        <ErrorBoundary {...props} />
      </body>
    </html>
  );
}
