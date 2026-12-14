"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  readShowcaseFilters,
  writeShowcaseFilters,
} from "@/features/showcase/filters";

import { radarScenarioSchema } from "./preview-scenarios";

const previewPath = "/design-system/radar";

export function RadarDemoLink({
  destination,
}: {
  destination: "home" | "offers";
}) {
  const params = useSearchParams();
  const filters = readShowcaseFilters(params);
  const scenario = radarScenarioSchema.safeParse(params.get("cenario"));
  const query = writeShowcaseFilters(
    filters,
    new URLSearchParams(destination === "offers" ? "ofertas=1" : ""),
  );
  const preview = usePathname() === previewPath && scenario.success;
  if (preview) query.set("cenario", scenario.data);
  if (destination === "home") {
    const path = preview ? previewPath : "/";
    return (
      <Link
        href={`${path}${query.size ? "?" + query : ""}#radar-de-ofertas`}
        className="mx-auto w-full max-w-6xl rounded-sm text-body-md underline underline-offset-4"
      >
        Voltar ao Radar
      </Link>
    );
  }

  // O destino público será /busca?ofertas=1 quando a busca estiver disponível.

  return (
    <Link
      href={`${previewPath}?${query}`}
      className="inline-flex min-h-11 items-center gap-2 rounded-control border border-outline-control px-4 text-label-lg text-on-surface hover:bg-surface-container-high motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
    >
      Ver todas <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}
