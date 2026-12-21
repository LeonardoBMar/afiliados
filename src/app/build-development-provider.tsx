"use client";
import { themeCookie } from "@/features/appearance/theme.mts";
import {
  DevelopmentBuild,
  useBuildDemoEdits,
} from "@/features/build/development-build";
import { LocalDataControls } from "@/features/build/local-data-controls";
import { BuildAccessContext } from "@/features/navigation/build-access";
import { SearchAccessContext } from "@/features/navigation/header-controls";
import { GlobalSearch, HeroSearch } from "@/features/search/global-search";
import { ClearHistoryContext } from "@/features/search/search-start";
import type { ReactNode } from "react";
type BuildDevelopmentProviderProps = {
  children: ReactNode;
};
export function HomeSearch() {
  return <HeroSearch />;
}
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
        <BuildAccessContext value={access}>
          <ClearHistoryContext
            value={(clear) => (
              <LocalDataControls
                themeCookie={themeCookie}
                searchesOnly
                onClear={clear}
              />
            )}
          >
            <SearchAccessContext value={<GlobalSearch />}>
              {children}
            </SearchAccessContext>
          </ClearHistoryContext>
        </BuildAccessContext>
      )}
    />
  );
}
