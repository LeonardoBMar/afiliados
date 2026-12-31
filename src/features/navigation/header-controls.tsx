"use client";
import { Compass, Wrench } from "lucide-react";
import { createContext, useContext, useSyncExternalStore } from "react";
import { categoryIcons } from "@/components/catalog/category-icons";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { DesktopAccessContext } from "@/lib/desktop-access";
import { focusWithinViewport } from "@/lib/focus";
import { BuildShortcut } from "./build-access";
import { BuildMenu } from "./build-menu";
import { NavigationDrawer } from "./navigation-drawer";
import { navigationLinkFor } from "./navigation-link";
import type { NavigationLink } from "./navigation-link";
import type { DesktopAccess } from "@/lib/desktop-access";
import type { ReactNode } from "react";
export const SearchAccessContext = createContext<ReactNode>(null);
const shortcuts = [
  { href: "#vitrine-titulo", name: "Jogos" },
  { href: "#radar-titulo", name: "Radar de Ofertas" },
  { href: "#curadoria-titulo", name: "Como funciona" },
];
const guidedShortcut = { href: "/modo-guiado", name: "Modo Guiado" };
const benchShortcut = { href: "/bancada", name: "Modo Bancada" };
const pageShortcuts = [
  { href: "/#radar-titulo", name: "Radar de Ofertas" },
  { href: "/como-funciona", name: "Como funciona" },
];
type HeaderControlsProps = {
  home: boolean;
  destinations?: readonly NavigationLink[];
  guidedAvailable?: boolean;
  benchAvailable?: boolean;
};
export function HeaderControls({
  home,
  destinations = [],
  guidedAvailable = false,
  benchAvailable = false,
}: HeaderControlsProps) {
  const desktop = useContext(DesktopAccessContext);
  const search = useContext(SearchAccessContext);
  const active = useSyncExternalStore(
    subscribeToHash,
    currentSection,
    () => "",
  );
  const destinationsForPage = home
    ? homeDestinations(active, guidedAvailable, benchAvailable)
    : [...destinations, ...pageShortcuts];
  const { modes, links, drawerLinks } = navigationDestinations(
    desktop,
    destinationsForPage,
  );

  return (
    <>
      {links.length > 0 && (
        <ul className="hidden items-center gap-1 lg:flex">
          {modes.length > 0 && (
            <li>
              <BuildMenu links={modes} />
            </li>
          )}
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
          <ThemeSwitch compact={Boolean(desktop)} />
        </div>
        {search}
        <BuildShortcut />
        <NavigationDrawer
          links={[
            {
              href: "/",
              name: "Início",
              current:
                home && !drawerLinks.some((link) => link.current)
                  ? "page"
                  : undefined,
            },
            ...drawerLinks,
          ]}
        />
      </div>
    </>
  );
}
function homeDestinations(
  active: string,
  guidedAvailable: boolean,
  benchAvailable: boolean,
): NavigationLink[] {
  return [
    ...(guidedAvailable ? [guidedShortcut] : []),
    ...(benchAvailable ? [benchShortcut] : []),
    ...shortcuts,
  ].map((link) => ({
    ...link,
    current: link.href === active ? "location" : undefined,
  }));
}
function navigationDestinations(
  desktop: DesktopAccess | null,
  destinationsForPage: readonly NavigationLink[],
) {
  if (!desktop)
    return {
      modes: [],
      links: destinationsForPage,
      drawerLinks: destinationsForPage,
    };
  const modes: NavigationLink[] = [
    {
      ...guidedShortcut,
      current: destinationsForPage.find(
        (link) => link.href === guidedShortcut.href,
      )?.current,
      support: { icon: Compass, description: "Encontre o PC ideal para você" },
    },
    {
      ...benchShortcut,
      current: destinationsForPage.find(
        (link) => link.href === benchShortcut.href,
      )?.current,
      support: { icon: Wrench, description: "Escolha peça por peça" },
    },
    {
      href: desktop.href,
      name: "PCs montados",
      current: desktop.section === "build" ? "location" : undefined,
      support: {
        icon: categoryIcons.computador,
        description: "Compare computadores completos",
      },
    },
  ];

  const links: NavigationLink[] = [
    {
      href: "/perifericos",
      name: "Periféricos",
      current: desktop.section === "peripherals" ? "page" : undefined,
    },
    {
      href: "/busca?ofertas=1",
      name: "Ofertas",
      current: desktop.section === "offers" ? "location" : undefined,
    },
  ];
  const drawerLinks = [
    ...modes,
    ...links,
    ...destinationsForPage.filter(
      (link) =>
        link.href !== guidedShortcut.href && link.href !== benchShortcut.href,
    ),
  ];
  return { modes, links, drawerLinks };
}
function currentSection() {
  const hash = window.location.hash;
  return hash === "#radar-de-ofertas" ? "#radar-titulo" : hash;
}
function keepShortcutVisible(title: HTMLElement) {
  // O conteúdo acima do destino pode mudar de altura após a navegação.
  const observer = new ResizeObserver(() => {
    if (document.activeElement === title) focusWithinViewport(title);
  });
  const controller = new AbortController();
  const { signal } = controller;
  function stop() {
    observer.disconnect();
    controller.abort();
  }
  title.addEventListener("blur", stop, { signal });
  for (const event of ["keydown", "pointerdown", "wheel"]) {
    window.addEventListener(event, stop, { signal, passive: true });
  }
  observer.observe(title.closest("main") ?? document.body);
  return stop;
}
function subscribeToHash(notify: () => void) {
  let stopTracking: (() => void) | undefined;
  // Repetir o mesmo atalho devolve o foco ao título sem emitir hashchange.
  function trackFocusedShortcut() {
    const title = document.activeElement;
    if (!(title instanceof HTMLHeadingElement)) return;
    const active = currentSection();
    if (
      `#${title.id}` !== active ||
      !shortcuts.some(({ href }) => href === active)
    )
      return;
    stopTracking?.();
    stopTracking = keepShortcutVisible(title);
  }
  function syncSection() {
    stopTracking?.();
    notify();
    const active = currentSection();
    // Voltar e Avançar restauram a rolagem, mas podem deixar o foco na seção anterior.
    if (!shortcuts.some(({ href }) => href === active)) return;
    const title = document.getElementById(active.slice(1));
    if (!title) return;
    // O hashchange pode chegar depois de Tab. Não interrompa a próxima interação.
    if (document.activeElement === title) {
      trackFocusedShortcut();
    } else if (
      document.activeElement === document.body ||
      document.activeElement?.matches("h2[tabindex]")
    ) {
      title.focus({ preventScroll: true });
    }
  }
  const controller = new AbortController();
  const { signal } = controller;
  document.addEventListener("focusin", trackFocusedShortcut, { signal });
  window.addEventListener("hashchange", syncSection, { signal });
  return () => {
    stopTracking?.();
    controller.abort();
  };
}
