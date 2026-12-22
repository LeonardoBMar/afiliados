"use client";
import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { useDialogBackdrop } from "@/lib/use-dialog-backdrop";
import type { ReactNode, Ref } from "react";
type BuildPanelSurfaceProps = {
  dialogId: string;
  dialogRef?: Ref<HTMLDialogElement>;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  onRequestClose: () => void;
};
export function BuildPanelSurface({
  dialogId,
  dialogRef,
  children,
  footer,
  onClose,
  onRequestClose,
}: BuildPanelSurfaceProps) {
  const backdrop = useDialogBackdrop(onRequestClose);
  const titleId = `${dialogId}-title`;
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
        onRequestClose();
      }}
      onKeyDown={cycleDialogFocus}
      {...backdrop}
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
            onClick={onRequestClose}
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
function usePanelFocus() {
  const close = useRef<HTMLButtonElement>(null);

  // Qualquer atualização do painel pode remover ou desabilitar o controle em foco.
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
