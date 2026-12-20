"use client";

import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cycleFocusEdges } from "@/lib/focus";

function usePanelFocus() {
  const close = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const button = close.current;
    const panel = button?.closest("dialog");
    const focused = document.activeElement;
    if (
      panel?.open &&
      (!panel.contains(focused) || focused?.matches(":disabled"))
    ) {
      button?.focus({ preventScroll: true });
    }
  });

  return close;
}

function cyclePanelFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "button:enabled, input:enabled, a[href], select:enabled",
    ),
  ).filter(
    (element) => element.tabIndex >= 0 && !element.closest("[hidden], [inert]"),
  );
  cycleFocusEdges(event, controls[0] ?? null, controls.at(-1) ?? null);
}

export function BuildPanelSurface({
  dialogId,
  dialogRef,
  children,
  footer,
  onClose,
  requestClose,
}: {
  dialogId: string;
  dialogRef?: Ref<HTMLDialogElement>;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  requestClose: () => void;
}) {
  const fromBackdrop = useRef(false);
  const titleId = dialogId + "-title";
  const close = usePanelFocus();

  return (
    <dialog
      ref={dialogRef}
      id={dialogId}
      aria-labelledby={titleId}
      closedby="any"
      data-build-panel
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-surface-container text-on-surface motion-safe:transition-transform motion-safe:duration-surface-enter motion-safe:ease-ui sm:max-w-110 sm:border-l sm:border-outline-variant motion-safe:starting:translate-x-full"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onKeyDown={cyclePanelFocus}
      onPointerDown={(event) => {
        fromBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (
          !("closedBy" in event.currentTarget) &&
          fromBackdrop.current &&
          event.target === event.currentTarget
        )
          requestClose();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-outline-variant p-gutter-md">
          <h2 id={titleId} className="text-headline-md">
            Minha Build
          </h2>
          <Button
            ref={close}
            aria-label="Fechar Minha Build"
            tone="neutral"
            size="sm"
            onClick={requestClose}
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
