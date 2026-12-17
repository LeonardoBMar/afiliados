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
