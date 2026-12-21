"use client";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
type HeaderCapsuleProps = { children: ReactNode };
export function HeaderCapsule({ children }: HeaderCapsuleProps) {
  const scrolled = useSyncExternalStore(
    subscribeToScroll,
    () => window.scrollY > 0,
    () => false,
  );

  return (
    <nav
      aria-label="Navegação principal"
      data-scrolled={scrolled}
      className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-2 rounded-full border border-outline-variant bg-surface-container/80 py-2 pr-2 pl-3 inset-shadow-specular backdrop-blur-xl data-[scrolled=true]:bg-surface-container/95 motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui sm:pl-5"
    >
      {children}
    </nav>
  );
}
function subscribeToScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}
