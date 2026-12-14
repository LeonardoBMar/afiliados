import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { HeaderCapsule } from "./header-capsule";
import { NavigationDrawer } from "./navigation-drawer";

const shortcuts = [
  { href: "#vitrine-titulo", name: "Jogos" },
  { href: "#radar-titulo", name: "Radar de Ofertas" },
  { href: "#curadoria-titulo", name: "Como funciona" },
];

export function Header({ home = true }: { home?: boolean }) {
  return (
    <header className="sticky top-4 z-20 mx-auto mt-4 w-full max-w-7xl px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="flex min-w-0 text-title-md">
          <Brand current={home ? "page" : undefined} compact />
        </div>
        {home && (
          <ul className="hidden gap-1 lg:flex">
            {shortcuts.map(({ href, name }) => (
              <li key={href}>
                <a
                  href={href}
                  className="inline-flex min-h-11 items-center rounded-full px-gutter-md text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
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
              { href: "/", name: "Início", current: home ? "page" : undefined },
              ...(home ? shortcuts : []),
            ]}
          />
        </div>
      </HeaderCapsule>
    </header>
  );
}
