"use client";
import { useEffect } from "react";
import { focusWithinViewport } from "@/lib/focus";

export function FilterFocus() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("filtro-") && id !== "criterios-atualizados") return;
    const target = document.getElementById(id);
    if (!target || !target.closest("aside")) return;
    for (const group of target.closest("aside")!.querySelectorAll("details"))
      if (group.contains(target)) group.open = true;
    if (
      document.activeElement === document.body ||
      document.activeElement === target
    )
      focusWithinViewport(target);
  }, []);
  return null;
}
