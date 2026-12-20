"use client";

import type { ReactNode } from "react";
import { DevelopmentBuild } from "@/features/build/development-build";
import { BuildAccessContext } from "@/features/navigation/build-access";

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
