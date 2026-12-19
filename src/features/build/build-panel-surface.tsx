"use client";

import { useRef, type ReactNode, type Ref } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cycleFocusEdges } from "@/lib/focus";

export function BuildPanelSurface({
  dialogId,
  dialogRef,
  children,
  footer,
  onClose,
}: {
  dialogId: string;
  dialogRef?: Ref<HTMLDialogElement>;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}) {
  const fromBackdrop = useRef(false);
  const titleId = dialogId + "-title";

  return (
    <dialog
      ref={dialogRef}
      id={dialogId}
      aria-labelledby={titleId}
      closedby="any"
      data-build-panel
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface-container text-on-surface motion-safe:transition-transform motion-safe:duration-surface-enter motion-safe:ease-ui sm:max-w-110 sm:border-l sm:border-outline-variant motion-safe:starting:translate-x-full"
      onClose={onClose}
      onKeyDown={(event) => {
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "button:enabled, input:enabled, a[href], select:enabled",
          ),
        ).filter(
          (element) =>
            element.tabIndex >= 0 && !element.closest("[hidden], [inert]"),
        );
        cycleFocusEdges(event, controls[0] ?? null, controls.at(-1) ?? null);
      }}
      onPointerDown={(event) => {
        fromBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (
          !("closedBy" in event.currentTarget) &&
          fromBackdrop.current &&
          event.target === event.currentTarget
        )
          event.currentTarget.close();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-outline-variant p-gutter-md">
          <h2 id={titleId} className="text-headline-md">
            Minha Build
          </h2>
          <Button
            aria-label="Fechar Minha Build"
            tone="neutral"
            size="sm"
            onClick={(event) => event.currentTarget.closest("dialog")?.close()}
          >
            <X aria-hidden="true" size={20} />
          </Button>
        </header>
        <div className="min-h-0 flex-1 space-y-gutter-md overflow-y-auto overscroll-contain p-gutter-md">
          {children}
        </div>
        {footer && (
          <footer className="shrink-0 space-y-gutter-sm border-t border-outline-variant p-gutter-md">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}
