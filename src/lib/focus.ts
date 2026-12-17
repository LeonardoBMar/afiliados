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
