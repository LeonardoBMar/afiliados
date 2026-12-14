import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";
import { HeaderCapsule } from "./header-capsule";

export function Header() {
  return (
    <header className="sticky top-4 z-20 mt-4 w-full px-gutter-md sm:px-page-margin">
      <HeaderCapsule>
        <div className="flex text-title-md">
          <Brand current="page" compact />
        </div>
        <ThemeSwitch />
      </HeaderCapsule>
    </header>
  );
}
