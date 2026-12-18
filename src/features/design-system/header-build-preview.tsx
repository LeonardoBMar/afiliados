"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { countBuildModels, type Build } from "@/features/build/schemas";
import { BuildAccessContext } from "@/features/navigation/build-access";

function sampleBuild(size: number): Build {
  return {
    formatVersion: 1,
    editRevision: 0,
    items: Array.from({ length: size }, (_, index) => ({
      modelId: `demo-${index + 1}`,
      kind: "component",
      mode: "buy",
      quantity: 2,
    })),
  };
}

export function HeaderBuildPreview({ children }: { children: ReactNode }) {
  const [build, setBuild] = useState(() => sampleBuild(1));
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const dialogId = useId();
  const titleId = useId();
  const count = countBuildModels(build);
  return (
    <BuildAccessContext
      value={{
        count,
        dialogId,
        open(trigger) {
          if (!dialog.current || dialog.current.open) return;
          origin.current = trigger;
          trigger.focus({ preventScroll: true });
          dialog.current.showModal();
        },
      }}
    >
      {children}
      <label className="flex flex-wrap items-center gap-gutter-sm text-label-md">
        Modelos na montagem de teste
        <select
          className="min-h-11 rounded-control border border-outline-control bg-surface-container px-gutter-sm text-on-surface"
          value={count}
          onChange={(event) =>
            setBuild(sampleBuild(Number(event.target.value)))
          }
        >
          {[0, 1, 99, 100].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <dialog
        ref={dialog}
        id={dialogId}
        aria-labelledby={titleId}
        data-navigation-preview
        className="m-auto w-11/12 max-w-sm rounded-lg border border-outline-control bg-surface-container p-gutter-md text-on-surface"
        onClose={() => {
          const trigger = origin.current;
          if (!trigger) return;
          const nav = trigger.closest("nav");
          const fallback = nav?.querySelector<HTMLButtonElement>(
            `[aria-controls="${dialogId}"]`,
          );
          (trigger.getClientRects().length ? trigger : fallback)?.focus({
            preventScroll: true,
          });
          origin.current = null;
        }}
      >
        <div className="space-y-gutter-sm">
          <h3 id={titleId} className="text-title-md">
            Minha Build
          </h3>
          <p className="text-body-md text-on-surface-variant">
            Montagem de teste com {count} {count === 1 ? "modelo" : "modelos"}.
          </p>
          <form method="dialog">
            <Button type="submit" tone="neutral">
              Fechar montagem de teste
            </Button>
          </form>
        </div>
      </dialog>
    </BuildAccessContext>
  );
}
