"use client";
import { useRef, useTransition } from "react";

export function useOfferTransition() {
  const [pending, startTransition] = useTransition();
  const active = useRef<symbol>(null);

  function invalidate() {
    active.current = null;
  }

  function run(check: (isCurrent: () => boolean) => Promise<void>) {
    if (active.current) return;
    const token = Symbol();
    active.current = token;
    function isCurrent() {
      return active.current === token;
    }
    startTransition(async () => {
      try {
        await check(isCurrent);
      } finally {
        if (isCurrent()) invalidate();
      }
    });
  }

  return { pending, run, invalidate };
}
