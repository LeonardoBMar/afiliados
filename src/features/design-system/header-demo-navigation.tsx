"use client";

import { ChevronDown, Cpu, Search } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { HeaderCapsule } from "@/features/navigation/header-capsule";
import { NavigationDrawer } from "@/features/navigation/navigation-drawer";

import {
  buildDestination,
  destinations,
  headerExampleSection,
  mountingDestinations,
  searchDestination,
  sectionDestinations,
} from "./header-destinations";

const start = headerExampleSection.id;

const navigationControlClasses =
  "inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full px-3 text-label-lg whitespace-nowrap text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-expanded:bg-surface-container-high aria-expanded:text-on-surface aria-[current=location]:bg-surface-container-high aria-[current=location]:text-on-surface aria-[current=location]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui";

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

export function HeaderDemoNavigation() {
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const active = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash.slice(1) || start,
    () => start,
  );
  const mountingActive = mountingDestinations.some(({ id }) => id === active);

  useEffect(() => {
    if (!open) return;

    function closeOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !disclosure.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <HeaderCapsule>
      <div className="flex min-w-0 text-title-md">
        <Brand
          href={`#${start}`}
          compact
          current={active === start ? "location" : undefined}
        />
      </div>
      <div className="hidden items-center gap-1 lg:flex">
        <div
          ref={disclosure}
          className="relative"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setOpen(false);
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
            {mountingDestinations.map(({ id, name }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={active === id ? "location" : undefined}
                  className="flex min-h-10 items-center rounded-control px-3 text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-[current=location]:bg-surface-container-high aria-[current=location]:text-on-surface"
                  onClick={() => setOpen(false)}
                >
                  {name}
                </a>
              </li>
            ))}
          </ul>
        </div>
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
          className={`${navigationControlClasses} border border-outline-variant bg-surface-container-low max-md:w-10 max-md:px-0`}
        >
          <Search aria-hidden="true" size={16} />
          <span className="hidden md:max-lg:inline xl:inline">
            {searchDestination.name}
          </span>
        </a>
        <div className="hidden md:flex">
          <ThemeSwitch />
        </div>
        <a
          href={`#${buildDestination.id}`}
          aria-label={buildDestination.name}
          aria-current={active === buildDestination.id ? "location" : undefined}
          className={`${navigationControlClasses} border border-outline-variant bg-surface-container-low max-md:w-10 max-md:px-0`}
        >
          <Cpu aria-hidden="true" size={16} />
          <span className="hidden md:inline">{buildDestination.name}</span>
        </a>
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
