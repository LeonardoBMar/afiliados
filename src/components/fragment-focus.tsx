"use client";
import { useEffect } from "react";
import { focusAndScroll } from "@/lib/focus";

type FragmentFocusProps = {
  sectionIds: readonly string[];
};
export function FragmentFocus({ sectionIds }: FragmentFocusProps) {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!sectionIds.includes(id)) return;

    // Durante a transição, o foco pode continuar no link da rota já oculta.
    const active = document.activeElement;
    if (active && active !== document.body && active.getClientRects().length)
      return;
    focusAndScroll(document.getElementById(id), "start");
  }, [sectionIds]);

  return null;
}
