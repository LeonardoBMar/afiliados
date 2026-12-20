"use client";

import type { ReactNode } from "react";
import { DevelopmentBuild } from "@/features/build/development-build";
import { BuildAccessContext } from "@/features/navigation/build-access";
import { LocalDataControls } from "@/features/build/local-data-controls";
import { themeCookie } from "@/features/appearance/theme.mts";

export function BuildPrivacyControls() {
  return <LocalDataControls themeCookie={themeCookie} />;
}

export function BuildDevelopmentProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DevelopmentBuild
      renderNavigation={(access) => (
        <BuildAccessContext value={access}>{children}</BuildAccessContext>
      )}
    />
  );
}
