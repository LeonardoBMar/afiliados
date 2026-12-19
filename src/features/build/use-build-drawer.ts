"use client";

import { useEffect, useId, useRef, useState } from "react";
import { focusWithinViewport, restoreDialogTrigger } from "@/lib/focus";

const historyKey = "kurotechBuildPanel";

export function useBuildDrawer() {
  const dialogId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const [opened, setOpened] = useState(false);
  const [highlight, setHighlight] = useState<string>();

  useEffect(() => {
    function syncHistory() {
      if (window.history.state?.[historyKey] !== dialogId)
        dialogRef.current?.close();
    }
    window.addEventListener("popstate", syncHistory);
    return () => window.removeEventListener("popstate", syncHistory);
  }, [dialogId]);

  function open(trigger: HTMLButtonElement, modelId?: string) {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open || document.querySelector("dialog:modal"))
      return;
    trigger.focus({ preventScroll: true });
    origin.current = trigger;
    dialog.showModal();
    window.history.pushState(
      { ...window.history.state, [historyKey]: dialogId },
      "",
    );
    setHighlight(modelId);
    setOpened(true);
  }

  function onClose() {
    if (window.history.state?.[historyKey] === dialogId) window.history.back();
    restoreDialogTrigger(origin.current, dialogId);
    origin.current = null;
    setOpened(false);
    setHighlight(undefined);
  }

  useEffect(() => {
    if (!opened || !highlight) return;
    const cards =
      dialogRef.current?.querySelectorAll<HTMLElement>("[data-build-model]");
    const item =
      cards &&
      Array.from(cards).find((card) => card.dataset.buildModel === highlight);
    focusWithinViewport(item ?? null);
  }, [opened, highlight]);

  return { dialogId, dialogRef, opened, open, onClose, highlight };
}
