"use client";
import Link from "next/link";
import { useState } from "react";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { Button } from "@/components/ui/button";
import { formatBrlFromCents } from "@/lib/format-currency";
import { readRecommendedBuild } from "./actions";
import type { useBuildDemoEdits } from "./development-build";

type RestoreRecommendationProps = {
  edits: NonNullable<ReturnType<typeof useBuildDemoEdits>>;
};
type AvailablePrices = Extract<
  RestoreRecommendationProps["edits"]["snapshot"]["prices"],
  { status: "available" }
>;
export function RestoreRecommendation({ edits }: RestoreRecommendationProps) {
  const { run, pending, invalidate } = useOfferTransition();
  const [failed, setFailed] = useState(false);
  const {
    snapshot: { build, prices },
    busy,
    open,
    edit,
  } = edits;
  const { origin } = build;
  if (!origin) return null;

  function restore(trigger: HTMLButtonElement) {
    if (!origin) return;
    const group = trigger.closest("details");
    setFailed(false);
    run(async (isCurrent) => {
      function close() {
        if (!group?.open) invalidate();
      }
      group?.addEventListener("toggle", close);
      try {
        const result = await readRecommendedBuild(build).catch(() => null);
        if (!isCurrent() || !trigger.isConnected || !group?.open) return;
        if (result?.status !== "available") {
          setFailed(true);
          return;
        }
        edit(
          { type: "restore", origin, items: result.items },
          { base: build, onConfirmation: () => open(trigger) },
        );
      } finally {
        group?.removeEventListener("toggle", close);
      }
    });
  }
  return (
    <div className="grid gap-2">
      <OriginSummary origin={origin} prices={prices} />
      <Button
        tone="neutral"
        disabled={busy || pending}
        onClick={(event) => void restore(event.currentTarget)}
      >
        {pending
          ? "Reconferindo configuração…"
          : "Restaurar configuração recomendada"}
      </Button>
      {failed && (
        <p role="alert">
          Não foi possível reconferir esta versão.{" "}
          <Link className="underline" href="/modo-guiado">
            Fazer nova consulta
          </Link>
        </p>
      )}
    </div>
  );
}

function OriginSummary({
  origin,
  prices,
}: {
  origin: NonNullable<
    RestoreRecommendationProps["edits"]["snapshot"]["build"]["origin"]
  >;
  prices: RestoreRecommendationProps["edits"]["snapshot"]["prices"];
}) {
  const current = prices.status === "available" ? prices : undefined;
  return (
    <>
      <p className="wrap-anywhere">
        {origin.kind === "desktop"
          ? `PC montado de origem · ${origin.id}`
          : "Recomendação de origem"}{" "}
        · Revisão {origin.revision}
        {current?.personalized && " · Personalizada"}
      </p>
      {origin.kind === "desktop" && current && (
        <DesktopOrigin pc={current.desktopOrigin} />
      )}
    </>
  );
}

function DesktopOrigin({ pc }: { pc: AvailablePrices["desktopOrigin"] }) {
  return (
    <>
      {pc && (
        <Link
          className="underline"
          href={`/produto/${encodeURIComponent(pc.slug)}`}
        >
          Ver {pc.name}{" "}
          {pc.verified ? "original" : `na revisão atual ${pc.revision}`} ·{" "}
          {pc.priceCents === undefined
            ? "Preço indisponível"
            : formatBrlFromCents(pc.priceCents)}
        </Link>
      )}
      {!pc?.verified && (
        <p role="status">
          PC retirado ou revisão alterada. A composição original não foi
          confirmada.
        </p>
      )}
    </>
  );
}
