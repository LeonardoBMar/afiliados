"use client";
import { useEffect, useRef, useState } from "react";
import { dialogEntry, pushDialogEntry } from "@/lib/dialog-history";
import { cycleDialogFocus } from "@/lib/focus";
import type { SyntheticEvent } from "react";

export function useSearchDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const entry = useRef<string>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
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
