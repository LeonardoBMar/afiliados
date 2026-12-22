"use client";
import { useEffect, useId, useRef, useState } from "react";
import {
  currentEntry,
  pushDialogEntry,
  requestDialogClose,
} from "@/lib/dialog-history";
import { focusWithinViewport, restoreDialogTrigger } from "@/lib/focus";
import type { DialogEntry } from "@/lib/dialog-history";
import type { RefObject } from "react";

function useDialogReturn(dialogRef: RefObject<HTMLDialogElement | null>) {
  const entryRef = useRef<DialogEntry>(null);
  useEffect(() => {
    function syncHistory(event: PopStateEvent) {
      if (!dialogRef.current?.open) return;
      // Só a volta à entrada que abriu o painel pertence ao diálogo. Se o
      // roteador a restaurar, o Guiado perde as respostas ainda em edição.
      if (entryRef.current && entryRef.current.origin === currentEntry())
        event.stopImmediatePropagation();
      dialogRef.current.close();
    }
    window.addEventListener("popstate", syncHistory, true);
    return () => window.removeEventListener("popstate", syncHistory, true);
  }, [dialogRef]);
  return entryRef;
}

function useDrawerFocus(dialogId: string, opened: boolean, highlight?: string) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const originRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (opened || !originRef.current) return;
    const trigger = originRef.current;
    originRef.current = null;
    const replacement = trigger.hasAttribute("data-build-notice-view")
      ? document.querySelector<HTMLButtonElement>("[data-build-notice-view]")
      : null;
    restoreDialogTrigger(replacement ?? trigger, dialogId);
  }, [opened, dialogId]);

  useEffect(() => {
    if (!opened || !highlight) return;
    const cards =
      dialogRef.current?.querySelectorAll<HTMLElement>("[data-build-model]");
    const item =
      cards &&
      Array.from(cards).find((card) => card.dataset.buildModel === highlight);
    focusWithinViewport(item ?? null);
  }, [opened, highlight]);

  return { dialogRef, originRef };
}

export function useBuildDrawer() {
  const dialogId = useId();
  const [opened, setOpened] = useState(false);
  const [highlight, setHighlight] = useState<string>();
  const { dialogRef, originRef } = useDrawerFocus(dialogId, opened, highlight);

  const entryRef = useDialogReturn(dialogRef);

  function open(trigger: HTMLButtonElement, modelId?: string) {
    const dialog = dialogRef.current;
    const modal = document.querySelector("dialog:modal");
    if (
      !dialog ||
      dialog.open ||
      (modal &&
        (!modal.hasAttribute("data-build-host") || !modal.contains(trigger)))
    )
      return;
    trigger.focus({ preventScroll: true });
    originRef.current = trigger;
    dialog.showModal();
    try {
      entryRef.current = pushDialogEntry();
    } catch {
      // O navegador pode bloquear a escrita no histórico.
      entryRef.current = null;
    }
    setHighlight(modelId);
    setOpened(true);
  }

  function requestClose() {
    requestDialogClose(dialogRef.current, entryRef.current);
  }

  function onClose() {
    if (dialogRef.current?.open) return;
    entryRef.current = null;
    setOpened(false);
    setHighlight(undefined);
  }

  function navigateAway() {
    entryRef.current = null;
    originRef.current = null;
    dialogRef.current?.close();
  }

  return {
    dialogId,
    dialogRef,
    opened,
    open,
    onClose,
    requestClose,
    highlight,
    navigateAway,
  };
}
