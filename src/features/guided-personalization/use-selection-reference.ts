"use client";
import { startTransition, useEffect, useState } from "react";
import { readDevelopmentBuild } from "@/features/build/actions";
import { useBuildDemoEdits } from "@/features/build/development-build";
import { exclusive } from "@/features/build/operations";
import { buildSchema } from "@/features/build/schemas";
import { positionsFor } from "@/features/build/selection-parts";
import { readGuidedParts } from "@/features/guided-setup/actions";
import { alternativeSession } from "@/features/guided-setup/session/guided-session";
import { readLaboratoryTower } from "@/features/search/actions";
import { positions } from "@/features/search/selection";
import type { BuildSnapshot } from "@/features/build/local-store";
import type { Build } from "@/features/build/schemas";
import type { SelectionEntry } from "@/features/search/selection";

export function useSelectionReference(entry?: SelectionEntry) {
  const edits = useBuildDemoEdits();
  const [loaded, setLoaded] = useState<{
    expires: number;
    snapshot: BuildSnapshot | null;
  }>();
  const temporary = entry?.origin === "guiado";
  const { expires, guided, laboratory } = entry ?? {};
  const key = guided?.key;
  const token = guided?.token;
  useEffect(() => {
    if (!temporary) return;
    let active = true;
    async function load() {
      if (!expires) return;
      const snapshot = await readReference(
        key && token ? { key, token } : undefined,
        laboratory,
      ).catch(() => null);
      if (active) setLoaded({ expires, snapshot });
    }
    queueMicrotask(() => {
      if (active) startTransition(load);
    });
    return () => {
      active = false;
    };
  }, [temporary, expires, key, token, laboratory]);
  if (!temporary) return edits?.snapshot;
  return loaded && loaded.expires === expires ? loaded.snapshot : undefined;
}
async function readReference(
  guided: SelectionEntry["guided"],
  laboratory?: boolean,
): Promise<BuildSnapshot | null> {
  if (!guided && !laboratory) return null;
  const reference = guided ? await recover(guided) : await demo();
  if (!reference?.items.length) return null;
  const build = buildSchema.parse({
    formatVersion: 1,
    editRevision: 0,
    ...reference,
  });
  return { build, prices: await readDevelopmentBuild(build, []) };
}
async function demo() {
  const items = await readLaboratoryTower();
  return {
    budgetCents: 650_000,
    items: items.map((part) => ({ ...part, kind: "component", mode: "buy" })),
  };
}
async function recover({ key, token }: NonNullable<SelectionEntry["guided"]>) {
  const saved = alternativeSession(key, token, Date.now());
  if (!saved) return;
  const reference = await readGuidedParts(saved);
  if (!reference) return;
  const { origin, profile, budgetCents, items } = reference;
  return {
    origin,
    profile,
    budgetCents,
    items: items.map(({ modelId, quantity, offerId }) => ({
      modelId,
      quantity,
      offerId,
      kind: "component",
      mode: "buy",
    })),
  };
}
export function validGuidedPosition(
  snapshot: BuildSnapshot,
  entry: SelectionEntry,
) {
  const { lines, target, current, role, quantity } = positionDetails(
    snapshot,
    entry,
  );
  if (target) return current?.quantity === Number(quantity);
  return (
    !lines.length &&
    quantity === "1" &&
    (role === "graphics" || role === "cooling")
  );
}
export function positionDetails(
  { build, prices }: BuildSnapshot,
  entry: SelectionEntry,
) {
  const role = positions[entry.category];
  const multiple = !exclusive(role === "monitor" ? "peripheral" : role);
  const lines = positionsFor(prices, role);
  const draft = currentDraft(entry, build);
  const target = draft ? (draft.target ?? undefined) : lines[0]?.modelId;
  const current = lines.find((row) => row.modelId === target);
  const quantity = draft?.quantity ?? String(current?.quantity ?? 1);
  const returnToRow = multiple && lines.some((line) => line.modelId !== target);
  return { role, multiple, lines, target, current, quantity, returnToRow };
}

function currentDraft(entry: SelectionEntry, build: Build) {
  return entry.draft?.revision === build.editRevision ? entry.draft : undefined;
}
