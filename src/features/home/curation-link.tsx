"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function CurationLink({
  fragment,
  children,
}: {
  fragment: string;
  children: ReactNode;
}) {
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    // O navegador pode restaurar só a rolagem ao recriar o documento.
    if (history.state?.curationReturn !== fragment) return;

    history.replaceState({ ...history.state, curationReturn: null }, "");
    const [navigation] = performance.getEntriesByType("navigation");
    if (
      navigation instanceof PerformanceNavigationTiming &&
      navigation.type === "back_forward" &&
      document.activeElement === document.body
    ) {
      link.current?.focus();
    }
  }, [fragment]);

  return (
    <a
      ref={link}
      href={`/como-funciona#${fragment}`}
      aria-labelledby={`curadoria-${fragment}`}
      className="group block h-full rounded-lg"
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
          return;
        history.replaceState(
          { ...history.state, curationReturn: fragment },
          "",
        );
      }}
    >
      {children}
    </a>
  );
}
