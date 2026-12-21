"use client";

import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BuildAccessContext } from "@/features/navigation/build-access";
import { cycleDialogFocus, restoreDialogTrigger } from "@/lib/focus";
import type { ReactNode } from "react";

type HeaderBuildPreviewProps = {
  children: ReactNode;
  counts: readonly number[];
};
export function HeaderBuildPreview({
  children,
  counts,
}: HeaderBuildPreviewProps) {
  const [selected, setSelected] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  const titleId = useId();
  const count = counts[selected] ?? 0;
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
      {counts.length > 1 && (
        <label className="flex flex-wrap items-center gap-gutter-sm text-label-md">
          Modelos na montagem de teste
          <select
            className="min-h-11 rounded-control border border-outline-control bg-surface-container px-gutter-sm text-on-surface"
            value={count}
            onChange={(event) => setSelected(event.currentTarget.selectedIndex)}
          >
            {counts.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      )}
      <dialog
        ref={dialog}
        id={dialogId}
        aria-labelledby={titleId}
        data-navigation-preview
        className="m-auto w-11/12 max-w-sm rounded-lg border border-outline-control bg-surface-container p-gutter-md text-on-surface"
        onKeyDown={cycleDialogFocus}
        onClose={() => {
          restoreDialogTrigger(origin.current, dialogId);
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
