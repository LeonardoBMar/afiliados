"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { readRecommendedBuild } from "./actions";
import type { useBuildDemoEdits } from "./development-build";

type RestoreRecommendationProps = {
  edits: NonNullable<ReturnType<typeof useBuildDemoEdits>>;
};
export function RestoreRecommendation({ edits }: RestoreRecommendationProps) {
  const [status, setStatus] = useState<"idle" | "loading" | "unavailable">(
    "idle",
  );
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
  async function restore(trigger: HTMLButtonElement) {
    if (!origin) return;
    setStatus("loading");
    try {
      const result = await readRecommendedBuild(build);
      if (result.status !== "available") {
        setStatus("unavailable");
        return;
      }
      setStatus("idle");
      if (trigger.isConnected)
        edit(
          { type: "restore", origin, items: result.items },
          { base: build, onConfirmation: () => open(trigger) },
        );
    } catch {
      setStatus("unavailable");
    }
  }
  return (
    <div className="grid gap-2">
      <p>
        Configuração recomendada · Revisão {origin.revision}
        {prices.status === "available" && !original && " · Personalizada"}
      </p>
      <Button
        tone="neutral"
        disabled={busy || status === "loading"}
        onClick={(event) => void restore(event.currentTarget)}
      >
        {status === "loading"
          ? "Reconferindo configuração…"
          : "Restaurar configuração recomendada"}
      </Button>
      {status === "unavailable" && (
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
