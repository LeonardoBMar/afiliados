"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { dialogEntry, pushDialogEntry } from "@/lib/dialog-history";
import { cycleDialogFocus, focusWithinViewport } from "@/lib/focus";
import type { SyntheticEvent } from "react";

export function useSearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const entry = useRef<string>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    function close() {
      if (entry.current && dialogEntry()?.id === entry.current) return;
      element?.close();
    }
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);

  function show(trigger: HTMLButtonElement) {
    if (dialog.current?.open) return;
    opener.current = trigger;
    trigger.focus({ preventScroll: true });
    try {
      const url = new URL(window.location.href);
      if (url.hash.startsWith("#produto-")) {
        url.hash = "";
        window.history.replaceState(window.history.state, "", url);
      }
      entry.current = pushDialogEntry().id;
    } catch {
      // Sem permissão de escrita, o diálogo fecha na própria página.
      entry.current = null;
    }
    setOpen(true);
  }

  function requestClose() {
    if (!entry.current || dialogEntry()?.id !== entry.current)
      return dialog.current?.close();
    entry.current = null;
    window.history.back();
  }

  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    requestClose();
  }

  function onClose() {
    if (dialog.current?.open) return;
    // O histórico pode tirar o foco nativo do acionador ao restaurar um fragmento.
    if (
      document.activeElement?.matches("body, main:target") &&
      opener.current?.isConnected
    )
      focusWithinViewport(opener.current);
    opener.current = null;
    entry.current = null;
    setOpen(false);
  }

  return {
    open,
    show,
    requestClose,
    dialog: { ref: dialog, onCancel, onClose, onKeyDown: cycleDialogFocus },
  };
}
