import { Brand } from "@/features/appearance/brand";
import { DesktopScope } from "@/lib/desktop-access";
import { HeaderCapsule } from "./header-capsule";
import { HeaderControls } from "./header-controls";
import type { NavigationLink } from "./navigation-link";

type HeaderProps = {
  home?: boolean;
  destinations?: readonly NavigationLink[];
  guidedAvailable?: boolean;
  benchAvailable?: boolean;
};
export function Header({
  home = true,
  destinations,
  guidedAvailable = false,
  benchAvailable = false,
}: HeaderProps) {
  return (
    <header className="sticky top-4 z-20 mx-auto mt-4 w-full max-w-7xl px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="@container flex w-32 min-w-0 text-title-md lg:max-w-32 lg:min-w-8 lg:flex-1">
          <Brand current={home ? "page" : undefined} compact />
        </div>
        <DesktopScope>
          <HeaderControls
            home={home}
            destinations={destinations}
            guidedAvailable={guidedAvailable}
            benchAvailable={benchAvailable}
          />
        </DesktopScope>
      </HeaderCapsule>
    </header>
  );
}
