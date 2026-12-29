"use client";
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { NavigationItems } from "./navigation-items";
import type { NavigationLink } from "./navigation-link";

type BuildMenuProps = { links: readonly NavigationLink[] };
export const navigationControlClasses =
  "inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-full px-3 text-label-lg lg:max-xl:px-1.5 whitespace-nowrap text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-expanded:bg-surface-container-high aria-expanded:text-on-surface aria-[current=location]:bg-surface-container-high aria-[current=location]:text-on-surface aria-[current=location]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui";
export function BuildMenu({ links }: BuildMenuProps) {
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const mountingActive = links.some((link) => link.current);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !disclosure.current?.contains(event.target)
      )
        setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      ref={disclosure}
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-current={!open && mountingActive ? "location" : undefined}
        className={navigationControlClasses}
        onClick={() => setOpen(!open)}
      >
        Montar PC
        <ChevronDown aria-hidden="true" size={16} />
      </button>
      <ul
        id={menuId}
        hidden={!open}
        className="absolute top-full left-0 mt-2 w-max min-w-full rounded-lg border border-outline bg-surface-container p-2 inset-shadow-specular motion-safe:transition-opacity motion-safe:duration-surface-enter motion-safe:ease-ui motion-safe:starting:opacity-0"
      >
        <NavigationItems links={links} onClose={() => setOpen(false)} />
      </ul>
    </div>
  );
}
