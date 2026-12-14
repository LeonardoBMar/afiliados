import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { HeaderCapsule } from "./header-capsule";
import { NavigationDrawer } from "./navigation-drawer";

export function Header({ home = true }: { home?: boolean }) {
  return (
    <header className="sticky top-4 z-20 mt-4 w-full px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="flex min-w-0 text-title-md">
          <Brand current={home ? "page" : undefined} compact />
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden md:flex">
            <ThemeSwitch />
          </div>
          <NavigationDrawer
            links={[
              { href: "/", name: "Início", current: home ? "page" : undefined },
            ]}
          />
        </div>
      </HeaderCapsule>
    </header>
  );
}
