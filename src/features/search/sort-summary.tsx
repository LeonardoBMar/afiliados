"use client";

import { useEffect, useRef } from "react";
import { focusWithinViewport } from "@/lib/focus";
import type { ReactNode } from "react";

type SortSummaryProps = { children: ReactNode };
export function SortSummary({ children }: SortSummaryProps) {
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = summary.current;
    const details = element?.closest("details");
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape" && details?.open) {
        details.open = false;
        focusWithinViewport(element);
      }
    }
    details?.addEventListener("keydown", dismiss);
    if (
      window.location.hash === "#ordenar" &&
      document.activeElement === document.body
    )
      focusWithinViewport(element);
    return () => details?.removeEventListener("keydown", dismiss);
  }, []);
  return (
    <summary
      id="ordenar"
      ref={summary}
      className="flex min-h-9 cursor-pointer scroll-mt-24 items-center justify-between gap-3 px-3"
    >
      {children}
    </summary>
  );
}
