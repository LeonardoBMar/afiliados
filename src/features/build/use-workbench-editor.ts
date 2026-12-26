"use client";
import { useEffect, useRef } from "react";
import { focusWithinViewport } from "@/lib/focus";
import type { useBuildDemoEdits } from "./development-build";
export type WorkbenchEditor = ReturnType<typeof useWorkbenchEditor>;
export function useWorkbenchEditor({
  edit,
  open,
  snapshot,
  busy,
}: NonNullable<ReturnType<typeof useBuildDemoEdits>>) {
  const focusTarget = useRef<{ type: "offer" | "mode"; id: string }>(null);
  const blocked = busy || snapshot.prices.status === "loading";
  useEffect(() => {
    if (blocked || !focusTarget.current) return;
    const { id, type } = focusTarget.current;
    focusTarget.current = null;
    if (document.activeElement !== document.body) return;
    const control =
      type === "offer"
        ? document.getElementById(`linha-${id}`)
        : Array.from(
            document.querySelectorAll<HTMLButtonElement>(
              "#workbench button[data-reuse]",
            ),
          ).find((button) => button.dataset.reuse === id);
    focusWithinViewport(control ?? document.getElementById("workbench"));
  }, [blocked, snapshot]);

  const { build } = snapshot;
  return {
    build,
    busy: blocked,
    onEdit: ((command, options) => {
      const trigger = options?.trigger;
      const row = trigger?.closest("tbody");
      edit(command, {
        base: build,
        ...options,
        confirmQuantity:
          command.type === "quantity" &&
          build.items.some(
            (item) =>
              item.modelId === command.modelId && item.kind === "component",
          ),
        onConfirmation: () => {
          if (trigger) open(trigger);
        },
        onApplied: () => {
          if (command.type === "mode" || command.type === "offer")
            focusTarget.current = { type: command.type, id: command.modelId };
          if (command.type === "remove")
            requestAnimationFrame(() => {
              if (document.activeElement !== document.body) return;
              focusWithinViewport(
                row?.isConnected ? row : document.getElementById("workbench"),
              );
            });
        },
      });
    }) satisfies typeof edit,
  };
}
