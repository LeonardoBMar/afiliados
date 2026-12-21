"use client";
import { useRef } from "react";
import type { MouseEvent, PointerEvent } from "react";

// O fechamento nativo já verifica se o gesto começou e terminou no fundo.
export function useDialogBackdrop(close: () => void) {
  const fromBackdrop = useRef(false);
  function onPointerDown(event: PointerEvent<HTMLDialogElement>) {
    fromBackdrop.current = event.target === event.currentTarget;
  }
  function onClick(event: MouseEvent<HTMLDialogElement>) {
    if (
      !("closedBy" in event.currentTarget) &&
      fromBackdrop.current &&
      event.target === event.currentTarget
    )
      close();
  }
  return { onPointerDown, onClick };
}
