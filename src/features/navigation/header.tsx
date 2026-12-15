import { Brand } from "@/features/appearance/brand";
import { HeaderCapsule } from "./header-capsule";
import { HeaderControls } from "./header-controls";
import type { NavigationLink } from "./navigation-drawer";

export function Header({
  home = true,
  destinations,
}: {
  home?: boolean;
  destinations?: readonly NavigationLink[];
}) {
  return (
    <header className="sticky top-4 z-20 mx-auto mt-4 w-full max-w-7xl px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="flex min-w-0 text-title-md">
          <Brand current={home ? "page" : undefined} compact />
        </div>
        <HeaderControls home={home} destinations={destinations} />
      </HeaderCapsule>
    </header>
  );
}
