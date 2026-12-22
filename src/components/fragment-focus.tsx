"use client";
import { useEffect } from "react";
import { focusAndScroll } from "@/lib/focus";

type FragmentFocusProps = {
  sectionIds: readonly string[];
};
export function FragmentFocus({ sectionIds }: FragmentFocusProps) {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!sectionIds.includes(id) || document.activeElement !== document.body)
      return;

    // O foco nativo ao abrir outro documento pode ocorrer antes da seção chegar.
    const heading = document.getElementById(id);
    focusAndScroll(heading, "start");
  }, [sectionIds]);

  return null;
}
