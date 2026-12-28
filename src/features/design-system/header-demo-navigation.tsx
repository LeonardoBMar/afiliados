"use client";
import { Search } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { BuildShortcut } from "@/features/navigation/build-access";
import {
  BuildMenu,
  navigationControlClasses,
} from "@/features/navigation/build-menu";
import { HeaderCapsule } from "@/features/navigation/header-capsule";
import { NavigationDrawer } from "@/features/navigation/navigation-drawer";
import {
  destinations,
  headerExampleSection,
  mountingDestinations,
  searchDestination,
  sectionDestinations,
} from "./header-destinations";
const start = headerExampleSection.id;
const shortcutClasses = `${navigationControlClasses} border border-outline-variant bg-surface-container-low max-md:w-10 max-md:px-0`;
export function HeaderDemoNavigation() {
  const active = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.slice(1) || start,
    () => start,
  );

  return (
    <HeaderCapsule>
      <div className="@container flex w-32 min-w-0 text-title-md">
        <Brand
          href={`#${start}`}
          compact
          current={active === start ? "location" : undefined}
        />
      </div>
      <div className="hidden items-center gap-1 lg:flex">
        <BuildMenu
          links={mountingDestinations.map(({ id, name }) => ({
            name,
            href: `#${id}`,
            current: active === id ? "location" : undefined,
          }))}
        />
        {sectionDestinations.map(({ id, name }) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? "location" : undefined}
            className={navigationControlClasses}
          >
            {name}
          </a>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-1 md:gap-2">
        <a
          href={`#${searchDestination.id}`}
          aria-label={searchDestination.name}
          aria-current={
            active === searchDestination.id ? "location" : undefined
          }
          className={shortcutClasses}
        >
          <Search aria-hidden="true" size={16} />
          <span className="hidden md:max-lg:inline xl:inline">
            {searchDestination.name}
          </span>
        </a>
        <div className="hidden md:flex">
          <ThemeSwitch />
        </div>
        <BuildShortcut />
        <NavigationDrawer
          links={[{ id: start, name: "Início" }, ...destinations].map(
            ({ id, name }) => ({
              href: `#${id}`,
              name,
              current: active === id ? "location" : undefined,
            }),
          )}
        />
      </div>
    </HeaderCapsule>
  );
}
function subscribeToHash(onChange: () => void) {
  const sections = new Set<string>([
    start,
    ...destinations.map(({ id }) => id),
  ]);
  function syncLocation(event: HashChangeEvent) {
    onChange();
    // Leitores de tela devem acompanhar também Voltar e Avançar.
    const id = window.location.hash.slice(1);
    if (!id && !sections.has(new URL(event.oldURL).hash.slice(1))) return;
    const target = id || start;
    if (sections.has(target))
      document.getElementById(target)?.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", syncLocation);
  return () => window.removeEventListener("hashchange", syncLocation);
}
