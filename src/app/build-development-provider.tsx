"use client";
import { themeCookie } from "@/features/appearance/theme.mts";
import {
  DevelopmentBuild,
  useBuildDemoEdits,
} from "@/features/build/development-build";
import { LocalDataControls } from "@/features/build/local-data-controls";
import { BuildAccessContext } from "@/features/navigation/build-access";
import type { ReactNode } from "react";
type BuildDevelopmentProviderProps = {
  children: ReactNode;
};
export function BuildPrivacyControls() {
  const edits = useBuildDemoEdits();
  return (
    <LocalDataControls themeCookie={themeCookie} onClear={edits?.onClear} />
  );
}
export function BuildDevelopmentProvider({
  children,
}: BuildDevelopmentProviderProps) {
  return (
    <DevelopmentBuild
      renderNavigation={(access) => (
        <BuildAccessContext value={access}>{children}</BuildAccessContext>
      )}
    />
  );
}
