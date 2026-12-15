"use client";

import { useSyncExternalStore } from "react";
import { navigationLinkFor, type NavigationLink } from "./navigation-link";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { NavigationDrawer } from "./navigation-drawer";

const shortcuts = [
  { href: "#vitrine-titulo", name: "Jogos" },
  { href: "#radar-titulo", name: "Radar de Ofertas" },
  { href: "#curadoria-titulo", name: "Como funciona" },
];
const guidedShortcut = { href: "/modo-guiado", name: "Modo Guiado" };

function currentSection() {
  const hash = window.location.hash;
  return hash === "#radar-de-ofertas" ? "#radar-titulo" : hash;
}

function subscribeToHash(notify: () => void) {
  function syncSection() {
    notify();
    const active = currentSection();
    // Voltar e Avançar restauram a rolagem, mas podem deixar o foco na seção anterior.
    if (!shortcuts.some(({ href }) => href === active)) return;
    const title = document.getElementById(active.slice(1));
    if (!title) return;
    // O hashchange pode chegar depois de Tab. Não interrompa a próxima interação.
    if (
      document.activeElement === document.body ||
      document.activeElement?.matches("h2[tabindex]")
    ) {
      title.focus({ preventScroll: true });
    }
    // Após uma mudança de largura, a posição salva pode apontar para fora da tela.
    requestAnimationFrame(() => {
      if (document.activeElement !== title) return;
      const { top, bottom } = title.getBoundingClientRect();
      const margin = Number.parseFloat(getComputedStyle(title).scrollMarginTop);
      if (top < margin || bottom > window.innerHeight) {
        title.scrollIntoView({ block: "start" });
      }
    });
  }
  window.addEventListener("hashchange", syncSection);
  return () => window.removeEventListener("hashchange", syncSection);
}

export function HeaderControls({
  home,
  destinations = [],
  guidedAvailable = false,
}: {
  home: boolean;
  destinations?: readonly NavigationLink[];
  guidedAvailable?: boolean;
}) {
  const active = useSyncExternalStore(
    subscribeToHash,
    currentSection,
    () => "",
  );
  const links: readonly NavigationLink[] = home
    ? (guidedAvailable ? [guidedShortcut, ...shortcuts] : shortcuts).map(
        (link) => ({
          ...link,
          current: link.href === active ? "location" : undefined,
        }),
      )
    : destinations;

  return (
    <>
      {links.length > 0 && (
        <ul className="hidden gap-1 lg:flex">
          {links.map(({ href, name, current }) => {
            const DesktopLink = navigationLinkFor(href);
            return (
              <li key={href}>
                <DesktopLink
                  href={href}
                  aria-current={current}
                  className="inline-flex min-h-11 items-center rounded-full px-gutter-md text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-[current]:bg-surface-container-high aria-[current]:text-on-surface aria-[current]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
                >
                  {name}
                </DesktopLink>
              </li>
            );
          })}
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
