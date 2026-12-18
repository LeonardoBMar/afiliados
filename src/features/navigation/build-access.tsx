"use client";

import { Cpu } from "lucide-react";
import { createContext, useContext } from "react";

type BuildAccess = {
  count: number;
  dialogId: string;
  open: (origin: HTMLButtonElement) => void;
};

export const BuildAccessContext = createContext<BuildAccess | null>(null);

const shortcutClasses = {
  header:
    "relative inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-outline-control bg-primary px-3 text-label-lg whitespace-nowrap text-on-primary hover:bg-primary-hover max-md:w-11 max-md:px-0",
  menu: "flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
};

export function BuildShortcut({
  menuOrigin,
}: {
  menuOrigin?: () => HTMLButtonElement | null;
}) {
  const access = useContext(BuildAccessContext);
  if (!access) return null;
  const { count, dialogId, open } = access;
  const badge = count > 99 ? "99+" : count;
  const name =
    count > 0
      ? `Minha Build, ${count} ${count === 1 ? "modelo" : "modelos"}`
      : "Minha Build";
  return (
    <button
      type="button"
      aria-label={name}
      aria-controls={dialogId}
      aria-haspopup="dialog"
      className={menuOrigin ? shortcutClasses.menu : shortcutClasses.header}
      onClick={(event) => {
        const origin = menuOrigin ? menuOrigin() : event.currentTarget;
        if (origin) open(origin);
      }}
    >
      <Cpu aria-hidden="true" size={16} />
      <span className={menuOrigin ? undefined : "max-md:sr-only"}>
        Minha Build
      </span>
      {count > 0 && (
        <span
          aria-hidden="true"
          className={
            menuOrigin
              ? "ml-auto font-mono text-mono-xs"
              : "rounded-full bg-secondary px-1.5 font-mono text-mono-xs text-on-secondary max-md:absolute max-md:-top-1 max-md:-right-1"
          }
        >
          {badge}
        </span>
      )}
    </button>
  );
}
