"use client";

import { useSyncExternalStore } from "react";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { NavigationDrawer } from "./navigation-drawer";

const shortcuts = [
  { href: "#vitrine-titulo", name: "Jogos" },
  { href: "#radar-titulo", name: "Radar de Ofertas" },
  { href: "#curadoria-titulo", name: "Como funciona" },
];

function subscribeToHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
}

export function HeaderControls({ home }: { home: boolean }) {
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const active = hash === "#radar-de-ofertas" ? "#radar-titulo" : hash;
  const links = home
    ? shortcuts.map((link) => ({
        ...link,
        current: link.href === active ? ("location" as const) : undefined,
      }))
    : [];
  return (
    <>
      {home && (
        <ul className="hidden gap-1 lg:flex">
          {links.map(({ href, name, current }) => (
            <li key={href}>
              <a
                href={href}
                aria-current={current}
                className="inline-flex min-h-11 items-center rounded-full px-gutter-md text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-[current=location]:bg-surface-container-high aria-[current=location]:text-on-surface aria-[current=location]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
              >
                {name}
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2">
        <div className="hidden md:flex">
          <ThemeSwitch />
        </div>
        <NavigationDrawer
          links={[
            {
              href: "/",
              name: "Início",
              current:
                home && !links.some((link) => link.current)
                  ? "page"
                  : undefined,
            },
            ...links,
          ]}
        />
      </div>
    </>
  );
}
