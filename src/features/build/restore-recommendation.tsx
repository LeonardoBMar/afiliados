"use client";
import Link from "next/link";
import { useState } from "react";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { Button } from "@/components/ui/button";
import { readRecommendedBuild } from "./actions";
import type { useBuildDemoEdits } from "./development-build";

type RestoreRecommendationProps = {
  edits: NonNullable<ReturnType<typeof useBuildDemoEdits>>;
};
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
  const evidence = prices.status === "available" ? prices.evidence : undefined;
  const original =
    evidence?.id === origin.id && evidence.revision === origin.revision;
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
      <p>
        Configuração recomendada · Revisão {origin.revision}
        {prices.status === "available" && !original && " · Personalizada"}
      </p>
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
