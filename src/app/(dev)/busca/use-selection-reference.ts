"use client";
import { startTransition, useEffect, useState } from "react";
import { readDevelopmentBuild } from "@/features/build/actions";
import { useBuildDemoEdits } from "@/features/build/development-build";
import { buildSchema } from "@/features/build/schemas";
import { readGuidedParts } from "@/features/guided-setup/actions";
import { alternativeSession } from "@/features/guided-setup/session/guided-session";
import { readLaboratoryTower } from "@/features/search/actions";
import type { BuildSnapshot } from "@/features/build/local-store";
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
    if (!temporary || !expires) return;
    let active = true;
    startTransition(async () => {
      const snapshot = await readReference(
        key && token ? { key, token } : undefined,
        laboratory,
      ).catch(() => null);
      if (active) setLoaded({ expires, snapshot });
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
  const { submission } = saved;
  const parts = await readGuidedParts(saved);
  if (!parts) return;
  const { budgetCents, ...profile } = submission.request;
  return { ...parts, profile, budgetCents };
}
