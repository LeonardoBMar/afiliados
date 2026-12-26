"use client";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { gameLabels, priorityLabels } from "@/features/catalog/profile-labels";
import {
  brlBudgetErrors,
  formatBrlBudget,
  parseBrlBudget,
} from "@/lib/brl-budget";
import { formatBrlFromCents } from "@/lib/format-currency";
import { formatBrasiliaDateTime } from "@/lib/format-date";
import { lineStatus } from "./build-panel-content";
import type { BuildSnapshot } from "./local-store";
import type { Prices } from "./workbench-table";
import type { ReactNode } from "react";
type WorkbenchOptionsProps = {
  snapshot: BuildSnapshot;
  busy: boolean;
  full?: boolean;
  onBudget: (
    budgetCents: number | undefined,
    trigger: HTMLButtonElement,
  ) => void;
  onClear: (trigger: HTMLButtonElement) => void;
  onCheck?: () => void;
  children?: ReactNode;
};
type CurrentReviewProps = {
  review: Prices["evidence"];
  profile: BuildSnapshot["build"]["profile"];
};
type BudgetFormProps = Pick<WorkbenchOptionsProps, "busy" | "onBudget"> & {
  budget?: number;
  revision: number;
};
export function WorkbenchOptions({
  snapshot,
  full,
  busy,
  onBudget,
  onClear,
  onCheck,
  children,
}: WorkbenchOptionsProps) {
  const { build, prices } = snapshot;
  const { budgetCents } = build;
  return (
    <div className="grid gap-2 text-body-sm">
      <Overview snapshot={snapshot} full={full} />
      <details>
        <summary className="min-h-11 cursor-pointer py-3 text-label-lg">
          Mais opções
        </summary>
        <div className="grid gap-4 rounded-lg border border-outline-variant bg-surface-container-low p-4 md:grid-cols-2">
          <BudgetForm
            budget={budgetCents}
            revision={build.editRevision}
            busy={busy}
            onBudget={onBudget}
          />
          <div className="flex flex-wrap items-start gap-2">
            {onCheck && (
              <Button tone="neutral" onClick={onCheck}>
                Revisar compatibilidade
              </Button>
            )}
            {children}
            {prices.status === "available" && (
              <CopyList key={`copy-${build.editRevision}`} prices={prices} />
            )}
            {build.items.length > 0 && (
              <Button
                tone="danger"
                disabled={busy}
                onClick={(event) => onClear(event.currentTarget)}
              >
                Limpar montagem
              </Button>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
function BudgetForm({ budget, revision, busy, onBudget }: BudgetFormProps) {
  const field = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{
    revision: number;
    value: string;
    error?: string;
  }>();
  const current = draft?.revision === revision ? draft : undefined;
  const value =
    current?.value ?? (budget === undefined ? "" : formatBrlBudget(budget));
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const result = parseBrlBudget(value);
        if (result.error) {
          setDraft({ revision, value, error: brlBudgetErrors[result.error] });
          field.current?.focus();
          return;
        }
        const trigger = event.currentTarget.querySelector<HTMLButtonElement>(
          "button[type=submit]",
        );
        if (trigger) onBudget(result.cents, trigger);
      }}
    >
      <Input
        ref={field}
        name="budget"
        label="Teto do PC (R$)"
        hint="Somente peças a comprar, sem frete."
        inputMode="decimal"
        value={value}
        error={current?.error}
        onChange={(event) =>
          setDraft({ revision, value: event.currentTarget.value })
        }
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" aria-disabled={busy}>
          Salvar teto
        </Button>
        {budget !== undefined && (
          <Button
            tone="neutral"
            disabled={busy}
            onClick={(event) => {
              field.current?.focus();
              onBudget(undefined, event.currentTarget);
            }}
          >
            Remover teto
          </Button>
        )}
      </div>
    </form>
  );
}
function CopyList({ prices }: { prices: Prices }) {
  const [message, setMessage] = useState("");
  const copying = useRef(false);
  async function copy() {
    if (copying.current) return;
    copying.current = true;
    setMessage("");
    try {
      const lines = [
        `Minha Build · ${formatBrasiliaDateTime(new Date())} · Demonstração`,
        ...prices.items.map(copyLine),
        `Preços pendentes · ${prices.combined.pending}`,
      ];
      await navigator.clipboard.writeText(lines.join("\n"));
      setMessage("Lista copiada.");
    } catch {
      setMessage(
        "Não foi possível copiar a lista. Confira a permissão do navegador e tente novamente.",
      );
    } finally {
      copying.current = false;
    }
  }
  return (
    <div>
      <Button tone="neutral" onClick={copy}>
        Copiar lista
      </Button>
      <p role="status">{message}</p>
    </div>
  );
}
function CurrentReview({ review, profile }: CurrentReviewProps) {
  if (!review?.hasProfile || !profile) return null;
  const { benchmark } = review;
  return (
    <>
      <p>
        PC revisado · {review.name} · Revisão {review.revision}
      </p>
      {profile.purpose !== "study-work" && (
        <p>
          {benchmark
            ? `${benchmark.fps} FPS médios · ${benchmark.preset}${benchmark.simulated ? " · Simulação" : ""}`
            : "FPS indisponível para este perfil"}
        </p>
      )}
    </>
  );
}
function Overview({
  snapshot,
  full,
}: Pick<WorkbenchOptionsProps, "snapshot" | "full">) {
  const { profile } = snapshot.build;
  const {
    balanceCents: balance,
    pc,
    evidence,
  } = snapshot.prices.status === "available" ? snapshot.prices : {};
  const partial = pc?.status !== "total" || full === false;
  return (
    <>
      {profile && (
        <p>
          {profile.purpose === "study-work"
            ? `Estudo e trabalho · ${profile.workload}`
            : `${gameLabels[profile.game]} · ${profile.resolution} · ${priorityLabels[profile.priority]}`}
        </p>
      )}
      <CurrentReview review={evidence} profile={profile} />
      {balance !== undefined && (
        <p>
          {balance < 0 ? "Excesso" : "Saldo"}
          {partial && " parcial"} · {formatBrlFromCents(Math.abs(balance))}
        </p>
      )}
    </>
  );
}
function copyLine(item: Prices["items"][number]) {
  const name =
    item.name
      ?.replace(/(?:https?:\/\/|www\.)\S+/gi, "")
      .replace(/\s+/g, " ")
      .trim() || "Modelo não identificado";
  const detail =
    item.status === "priced" && item.offer
      ? `${formatBrlFromCents(item.offer.pixCents)} no PIX`
      : lineStatus[item.status];
  return `${item.quantity} × ${name} · ${detail}`;
}
