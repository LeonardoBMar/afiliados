"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";
import type { GuidedPosition } from "./guided-session";

const originSelector = "[data-guided-focus], a[href]";
const changeSelector = "[data-guided-change]";

function positionFor(origin: Element | null): GuidedPosition {
  const marker = origin?.closest(originSelector);
  const key = marker?.getAttribute("data-guided-focus");
  const href = marker?.getAttribute("href");
  return {
    focus: key ? `control:${key}` : href ? `link:${href}` : undefined,
    x: window.scrollX,
    y: window.scrollY,
  };
}

function restorePosition(
  panel: HTMLElement,
  position: GuidedPosition | undefined,
) {
  const change = panel.querySelector<HTMLElement>(changeSelector);
  if (change) {
    change.focus();
    return;
  }
  const origin = position?.focus
    ? Array.from(document.querySelectorAll<HTMLElement>(originSelector)).find(
        (element) => positionFor(element).focus === position.focus,
      )
    : undefined;
  const heading = panel.querySelector<HTMLElement>(
    '[data-guided-focus="resultado"]',
  );
  const details = origin?.closest("details");
  if (details) details.open = true;
  const target = origin ?? heading;
  target?.focus({ preventScroll: true });
  if (position) {
    if (position.x !== window.scrollX || position.y !== window.scrollY)
      window.scrollTo(position.x, position.y);
    // Mudanças de largura podem deslocar o controle para fora da posição salva.
    if (target) {
      const { top, bottom } = target.getBoundingClientRect();
      const header = document.querySelector("header")?.getBoundingClientRect();
      if (top < (header?.bottom ?? 0) || bottom > window.innerHeight)
        target.scrollIntoView?.({ block: "center" });
    }
  } else {
    heading?.closest("section")?.scrollIntoView?.({ block: "start" });
  }
}

export function useGuidedPosition(
  panel: RefObject<HTMLDivElement | null>,
  restoration: { position?: GuidedPosition } | undefined,
  save: (position: GuidedPosition) => void,
) {
  const capture = useEffectEvent((origin: Element | null) =>
    save(positionFor(origin)),
  );

  useEffect(() => {
    const pathname = window.location.pathname;
    let awayPosition: GuidedPosition | undefined;
    let animationFrame: number | undefined;

    const onClick = (event: MouseEvent) => {
      if (
        window.location.pathname === pathname &&
        event.target instanceof Element &&
        event.target.closest(originSelector)
      )
        capture(event.target);
    };
    const onScroll = () => {
      if (animationFrame !== undefined || window.location.pathname !== pathname)
        return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = undefined;
        capture(document.activeElement);
      });
    };
    const onPageHide = () => capture(document.activeElement);
    const onBlur = () => {
      if (window.location.pathname !== pathname) return;
      const position = positionFor(document.activeElement);
      if (position.focus) awayPosition = position;
      capture(document.activeElement);
    };
    const onFocus = () => {
      if (
        awayPosition &&
        panel.current &&
        window.location.pathname === pathname
      )
        restorePosition(panel.current, awayPosition);
      awayPosition = undefined;
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
    };
  }, [panel]);

  useEffect(() => {
    const container = panel.current;
    if (!restoration || !container) return;

    function restoreWhenReady() {
      if (!container || container.querySelector("[data-guided-restoring]"))
        return;
      observer.disconnect();
      restorePosition(container, restoration?.position);
    }

    const observer = new MutationObserver(restoreWhenReady);
    observer.observe(container, {
      attributes: true,
      attributeFilter: ["data-guided-restoring"],
      childList: true,
      subtree: true,
    });
    restoreWhenReady();
    return () => observer.disconnect();
  }, [panel, restoration]);
}
