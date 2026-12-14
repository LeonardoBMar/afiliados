import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { HeaderCapsule } from "./header-capsule";

export function Header({ home = true }: { home?: boolean } = {}) {
  return (
    <header className="sticky top-4 z-20 mt-4 w-full px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="flex text-title-md">
          <Brand current={home ? "page" : undefined} compact />
        </div>
        <ThemeSwitch />
      </HeaderCapsule>
    </header>
  );
}
