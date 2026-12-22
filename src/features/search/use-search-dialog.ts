"use client";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  dialogEntry,
  pushDialogEntry,
  requestDialogClose,
} from "@/lib/dialog-history";
import { cycleDialogFocus, restoreDialogTrigger } from "@/lib/focus";
import type { DialogEntry } from "@/lib/dialog-history";
import type { SyntheticEvent } from "react";

export function useSearchDialog(afterClose?: () => void) {
  const id = useId();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const entry = useRef<DialogEntry>(null);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    if (!open) return;
    const element = dialog.current;
    element?.showModal();
    function close() {
      if (entry.current && dialogEntry()?.id === entry.current.id) return;
      element?.close();
    }
    window.addEventListener("popstate", close);
    return () => window.removeEventListener("popstate", close);
  }, [open]);

  function show(trigger: HTMLButtonElement) {
    if (dialog.current?.open || opener.current) return;
    opener.current = trigger;
    trigger.focus({ preventScroll: true });
    entry.current = pushSearchEntry();
    setOpen(true);
  }

  function isActive() {
    return dialog.current?.open && !entry.current?.closing;
  }

  function requestClose() {
    requestDialogClose(dialog.current, entry.current);
  }

  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    requestClose();
  }

  function onClose() {
    if (dialog.current?.open || !opener.current) return;
    afterClose?.();
    if (dialog.current) restoreSearchFocus(dialog.current, opener.current);
    opener.current = null;
    entry.current = null;
    setOpen(false);
  }

  return {
    open,
    titleId,
    show,
    requestClose,
    isActive,
    dialog: {
      id,
      "aria-labelledby": open ? titleId : undefined,
      ref: dialog,
      onCancel,
      onClose,
      onKeyDown: cycleDialogFocus,
    },
  };
}

function pushSearchEntry() {
  try {
    const url = new URL(window.location.href);
    if (url.hash.startsWith("#produto-")) {
      url.hash = "";
      window.history.replaceState(window.history.state, "", url);
    }
    return pushDialogEntry();
  } catch {
    // Sem permissão de escrita, o diálogo fecha na própria página.
    return null;
  }
}

function restoreSearchFocus(
  dialog: HTMLDialogElement,
  trigger: HTMLButtonElement,
) {
  // O histórico pode tirar o foco nativo do acionador ao restaurar um fragmento.
  const focused = document.activeElement;
  if (focused?.matches("body, main:target") || dialog.contains(focused))
    restoreDialogTrigger(
      trigger,
      dialog.id,
      document.getElementById("resultados"),
    );
}
