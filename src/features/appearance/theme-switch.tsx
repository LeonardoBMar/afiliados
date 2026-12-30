"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { surface, themeCookie, themeCookieDays } from "./theme.mts";
const themes = [
  { id: "dark", name: "Obsidian", label: "Obsidian, tema escuro", Icon: Moon },
  { id: "light", name: "Alabaster", label: "Alabaster, tema claro", Icon: Sun },
] as const;
type Theme = (typeof themes)[number]["id"];
type ThemeSwitchProps = { compact?: boolean };
export function ThemeSwitch({ compact = false }: ThemeSwitchProps) {
  // A página estática ainda desconhece a preferência aplicada pelo navegador.
  const activeTheme = useSyncExternalStore<Theme | undefined>(
    subscribe,
    currentTheme,
    () => undefined,
  );

  return (
    <div
      role="group"
      aria-label="Tema"
      className="inline-flex items-center gap-1 rounded-full border border-outline-variant bg-surface-container-low p-1"
    >
      {themes.map(({ id, name, label, Icon }) => (
        <button
          key={id}
          data-theme={id}
          type="button"
          aria-label={label}
          disabled={activeTheme === undefined}
          aria-pressed={
            activeTheme === undefined ? undefined : activeTheme === id
          }
          onClick={() => choose(id)}
          className={`inline-flex min-h-9 min-w-9 items-center justify-center gap-2 rounded-full border border-transparent px-2 text-label-md text-on-surface-variant enabled:hover:text-on-surface disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled disabled:text-on-disabled motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui ${compact ? "lg:px-1.5" : "lg:px-3"} theme-selected:inset-ring-2 theme-selected:inset-ring-info theme-selected:enabled:bg-surface-container-high theme-selected:enabled:text-on-surface`}
        >
          <Icon aria-hidden="true" size={16} />
          <span
            className={compact ? "hidden xl:inline" : "hidden lg:inline"}
            translate="no"
          >
            {name}
          </span>
        </button>
      ))}
    </div>
  );
}
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}
function currentTheme(): Theme {
  return document.documentElement.classList.contains("light")
    ? "light"
    : "dark";
}
function choose(theme: Theme) {
  document.documentElement.classList.toggle("light", theme === "light");
  const meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (meta) meta.content = surface[theme];
  try {
    document.cookie = `${themeCookie}=${theme}; Path=/; Max-Age=${themeCookieDays * 24 * 60 * 60}; SameSite=Lax`;
  } catch {
    // Com cookies bloqueados, mantenha a escolha na página atual.
  }
}
