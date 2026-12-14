"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  readShowcaseFilters,
  writeShowcaseFilters,
} from "@/features/showcase/filters";

export function RadarDemoLink({
  destination,
}: {
  destination: "home" | "offers";
}) {
  const filters = readShowcaseFilters(useSearchParams());
  if (destination === "home") {
    const query = writeShowcaseFilters(filters).toString();
    return (
      <Link
        href={`/${query ? "?" + query : ""}#radar-de-ofertas`}
        className="mx-auto w-full max-w-6xl rounded-sm text-body-md underline underline-offset-4"
      >
        Voltar ao Radar
      </Link>
    );
  }

  // O destino público será /busca?ofertas=1 quando a busca estiver disponível.
  const query = writeShowcaseFilters(
    filters,
    new URLSearchParams({ ofertas: "1" }),
  );
  return (
    <Link
      href={`/design-system/radar?${query}`}
      className="inline-flex min-h-11 items-center gap-2 rounded-control border border-outline-control px-4 text-label-lg text-on-surface hover:bg-surface-container-high motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
    >
      Ver todas <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
