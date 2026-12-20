"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  dialogHistoryKey as historyKey,
  nativeEntryKey,
} from "@/lib/dialog-history";
import { focusWithinViewport, restoreDialogTrigger } from "@/lib/focus";

function currentEntry() {
  return nativeEntryKey() ?? window.location.href;
}

function useDialogReturn(dialogRef: React.RefObject<HTMLDialogElement | null>) {
  const previousRef = useRef<string | null>(null);
  useEffect(() => {
    function syncHistory(event: PopStateEvent) {
      if (!dialogRef.current?.open) return;
      // Só a volta à entrada que abriu o painel pertence ao diálogo. Se o
      // roteador a restaurar, o Guiado perde as respostas ainda em edição.
      if (previousRef.current === currentEntry())
        event.stopImmediatePropagation();
      dialogRef.current.close();
    }
    window.addEventListener("popstate", syncHistory, true);
    return () => window.removeEventListener("popstate", syncHistory, true);
  }, [dialogRef]);
  return previousRef;
}

function useDrawerFocus(dialogId: string, opened: boolean, highlight?: string) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const originRef = useRef<HTMLButtonElement | null>(null);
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
  const sequence = useRef(0);
  const entry = useRef<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [highlight, setHighlight] = useState<string>();
  const { dialogRef, originRef } = useDrawerFocus(dialogId, opened, highlight);

  const previousRef = useDialogReturn(dialogRef);

  function open(trigger: HTMLButtonElement, modelId?: string) {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open || document.querySelector("dialog:modal"))
      return;
    trigger.focus({ preventScroll: true });
    originRef.current = trigger;
    dialog.showModal();
    previousRef.current = currentEntry();
    entry.current = `${dialogId}-${++sequence.current}`;
    window.history.pushState(
      { ...window.history.state, [historyKey]: entry.current },
      "",
    );
    setHighlight(modelId);
    setOpened(true);
  }

  function requestClose() {
    if (!entry.current) return;
    // Espere o popstate antes de liberar o foco para uma nova ação na página.
    if (window.history.state?.[historyKey] !== entry.current)
      return dialogRef.current?.close();
    entry.current = null;
    window.history.back();
  }

  function onClose() {
    if (dialogRef.current?.open) return;
    entry.current = null;
    setOpened(false);
    setHighlight(undefined);
  }

  function navigateAway() {
    entry.current = null;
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
