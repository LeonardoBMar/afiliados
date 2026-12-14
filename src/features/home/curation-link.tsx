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

    const [navigation] = performance.getEntriesByType("navigation");
    if (
      !(navigation instanceof PerformanceNavigationTiming) ||
      navigation.type !== "back_forward"
    )
      return;

    // Aguarde o navegador posicionar a âncora da URL antes de devolver o foco.
    function restoreFocus() {
      history.replaceState({ ...history.state, curationReturn: null }, "");
      if (
        document.activeElement === document.body ||
        document.activeElement?.matches("main:target, h2:target")
      ) {
        link.current?.focus();
      }
    }
    let frame: number;
    function scheduleFocus() {
      frame = requestAnimationFrame(restoreFocus);
    }
    if (document.readyState === "complete") scheduleFocus();
    else window.addEventListener("pageshow", scheduleFocus, { once: true });
    return () => {
      window.removeEventListener("pageshow", scheduleFocus);
      cancelAnimationFrame(frame);
    };
  }, [fragment]);

  return (
    <a
      ref={link}
      href={`/como-funciona#${fragment}`}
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
