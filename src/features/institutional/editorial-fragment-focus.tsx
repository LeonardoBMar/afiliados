"use client";

import { useEffect } from "react";

export function EditorialFragmentFocus({
  sectionIds,
}: {
  sectionIds: readonly string[];
}) {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!sectionIds.includes(id) || document.activeElement !== document.body)
      return;

    // O foco nativo ao abrir outro documento pode ocorrer antes da seção chegar.
    const heading = document.getElementById(id);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }, [sectionIds]);

  return null;
}
