"use client";
import { useEffect } from "react";
import { focusWithinViewport } from "@/lib/focus";

export function FilterFocus() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith("filtro-") && id !== "criterios-atualizados") return;
    const target = document.getElementById(id);
    if (!target || !target.closest("aside")) return;
    const toggle = document.getElementById("expand-search");
    if (
      target.closest("#search-shortcuts") &&
      toggle instanceof HTMLInputElement
    )
      toggle.checked = true;
    if (
      document.activeElement === document.body ||
      document.activeElement === target
    )
      focusWithinViewport(target);
  }, []);
  return null;
}
