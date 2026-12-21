import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Página não encontrada" };

export default function NotFound() {
  return (
    <main className="m-auto space-y-4 p-gutter-lg text-center">
      <h1 className="text-headline-md">Página não encontrada</h1>
      <p className="text-on-surface-variant">
        Confira o endereço ou volte à página inicial.
      </p>
      <Link
        href="/"
        className="inline-block text-label-lg text-info underline hover:text-on-surface"
      >
        Voltar à página inicial
      </Link>
    </main>
  );
}
