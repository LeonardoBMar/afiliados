import type { KeyboardEvent } from "react";
export function focusAndScroll(
  element: HTMLElement | null | undefined,
  block: ScrollLogicalPosition,
  target: Element | null | undefined = element,
) {
  if (!element) return;
  element.focus({ preventScroll: true });
  target?.scrollIntoView?.({ block });
  if (
    target &&
    block === "start" &&
    element.getBoundingClientRect().bottom > window.innerHeight
  )
    element.scrollIntoView?.({ block: "nearest" });
}

export function focusNotice(element: HTMLElement | null) {
  focusAndScroll(element, "center");
}

type TabCycleEvent = {
  key: string;
  shiftKey: boolean;
  target: EventTarget | null;
  preventDefault(): void;
};

export function cycleFocusEdges(
  event: TabCycleEvent,
  first: HTMLElement | null,
  last: HTMLElement | null,
) {
  if (event.key !== "Tab" || !first || !last) return false;
  const [from, to] = event.shiftKey ? [first, last] : [last, first];
  if (event.target !== from) return false;
  event.preventDefault();
  to.focus();
  return true;
}

export function focusWithinViewport(element: HTMLElement | null) {
  if (!element) return;
  const { top, bottom } = element.getBoundingClientRect();
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop);
  focusAndScroll(
    element,
    "start",
    top < margin || bottom > window.innerHeight ? element : null,
  );
}

export function restoreDialogTrigger(
  trigger: HTMLElement | null,
  dialogId: string,
  fallback: HTMLElement | null = null,
) {
  const scope = trigger?.closest("nav") ?? document;
  const controls = Array.from(
    scope.querySelectorAll<HTMLButtonElement>("button[aria-controls]"),
  );
  const replacement = controls.find(
    (button) =>
      button.getAttribute("aria-controls") === dialogId &&
      button.getClientRects().length,
  );
  focusWithinViewport(
    trigger?.getClientRects().length ? trigger : (replacement ?? fallback),
  );
}

export function cycleDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const controls = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>(
      "button:enabled, input:enabled, a[href], select:enabled, details > summary:first-of-type",
    ),
  ).filter(
    (element) => element.tabIndex >= 0 && !element.closest("[hidden], [inert]"),
  );
  cycleFocusEdges(event, controls[0] ?? null, controls.at(-1) ?? null);
}
