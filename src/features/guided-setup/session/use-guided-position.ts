"use client";
import { useEffect, useEffectEvent } from "react";
import type { GuidedPosition } from "./guided-session";
import type { RefObject } from "react";

const originSelector = "[data-guided-focus], a[href]";

function focusKey(marker: Element | null | undefined) {
  if (!marker) return undefined;
  const key = marker.getAttribute("data-guided-focus");
  if (key) return `control:${key}`;
  const href = marker.getAttribute("href");
  return href ? `link:${href}` : undefined;
}

function positionFor(origin: Element | null): GuidedPosition {
  return {
    focus: focusKey(origin?.closest(originSelector)),
    x: window.scrollX,
    y: window.scrollY,
  };
}

function resolveFocusTarget(panel: HTMLElement, focus?: string) {
  const origin = focus
    ? Array.from(document.querySelectorAll<HTMLElement>(originSelector)).find(
        (element) => focusKey(element) === focus,
      )
    : undefined;
  if (!origin)
    return panel.querySelector<HTMLElement>('[data-guided-focus="resultado"]');
  const details = origin.closest("details");
  if (details) details.open = true;
  return origin;
}

function restoreSavedScroll(target: HTMLElement | null, saved: GuidedPosition) {
  if (saved.x !== window.scrollX || saved.y !== window.scrollY)
    window.scrollTo(saved.x, saved.y);
  // Mudanças de largura podem deslocar o controle para fora da posição salva.
  if (!target) return;
  const { top, bottom } = target.getBoundingClientRect();
  const headerBottom =
    document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
  if (top < headerBottom || bottom > window.innerHeight)
    target.scrollIntoView?.({ block: "center" });
}

function restorePosition(panel: HTMLElement, position?: GuidedPosition) {
  const change = panel.querySelector<HTMLElement>("[data-guided-change]");
  if (change) {
    change.focus();
    return;
  }
  const target = resolveFocusTarget(panel, position?.focus);
  target?.focus({ preventScroll: true });
  if (position) restoreSavedScroll(target, position);
  else target?.closest("section")?.scrollIntoView?.({ block: "start" });
}

export function useGuidedPosition(
  panel: RefObject<HTMLDivElement | null>,
  restoration: { position?: GuidedPosition } | undefined,
  save: (position: GuidedPosition) => void,
) {
  const savePosition = useEffectEvent(save);

  useEffect(() => {
    const pathname = window.location.pathname;
    const controller = new AbortController();
    const { signal } = controller;
    function samePath() {
      return window.location.pathname === pathname;
    }
    function saveActive() {
      return savePosition(positionFor(document.activeElement));
    }
    let awayPosition: GuidedPosition | undefined;
    let animationFrame: number | undefined;

    function onClick(event: MouseEvent) {
      if (
        samePath() &&
        event.target instanceof Element &&
        event.target.closest(originSelector)
      )
        savePosition(positionFor(event.target));
    }
    function onScroll() {
      if (animationFrame !== undefined || !samePath()) return;
      animationFrame = requestAnimationFrame(() => {
        animationFrame = undefined;
        saveActive();
      });
    }
    function onBlur() {
      if (!samePath()) return;
      const position = positionFor(document.activeElement);
      if (position.focus) awayPosition = position;
      savePosition(position);
    }
    function onFocus() {
      if (awayPosition && panel.current && samePath())
        restorePosition(panel.current, awayPosition);
      awayPosition = undefined;
    }
    document.addEventListener("click", onClick, { capture: true, signal });
    document.addEventListener("auxclick", onClick, { capture: true, signal });
    window.addEventListener("scroll", onScroll, { passive: true, signal });
    window.addEventListener("pagehide", saveActive, { signal });
    window.addEventListener("blur", onBlur, { signal });
    window.addEventListener("focus", onFocus, { signal });
    return () => {
      controller.abort();
      if (animationFrame !== undefined) cancelAnimationFrame(animationFrame);
    };
  }, [panel]);

  useRestoredPosition(panel, restoration);
}

function useRestoredPosition(
  panel: RefObject<HTMLDivElement | null>,
  restoration: { position?: GuidedPosition } | undefined,
) {
  useEffect(() => {
    const container = panel.current;
    if (!restoration || !container) return;

    const { position } = restoration;
    if (!container.querySelector("[data-guided-restoring]")) {
      restorePosition(container, position);
      return;
    }

    const observer = new MutationObserver(() => {
      if (container.querySelector("[data-guided-restoring]")) return;
      observer.disconnect();
      restorePosition(container, position);
    });
    observer.observe(container, {
      attributes: true,
      attributeFilter: ["data-guided-restoring"],
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [panel, restoration]);
}
