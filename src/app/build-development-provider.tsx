"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { themeCookie } from "@/features/appearance/theme.mts";
import {
  DevelopmentBuild,
  useBuildDemoEdits,
} from "@/features/build/development-build";
import { LocalDataControls } from "@/features/build/local-data-controls";
import { BuildAccessContext } from "@/features/navigation/build-access";
import { SearchAccessContext } from "@/features/navigation/header-controls";
import {
  GlobalSearch,
  GlobalSearchContext,
  HeroSearch,
} from "@/features/search/global-search";
import { ClearHistoryContext } from "@/features/search/search-start";
import { useSearchDialog } from "@/features/search/use-search-dialog";
import {
  DesktopAccessContext,
  DesktopScopeContext,
} from "@/lib/desktop-access";
import { desktopNavigation } from "./desktop-navigation";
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
  const search = useSearchDialog();
  return (
    <GlobalSearchContext value={search}>
      <DevelopmentBuild
        renderNavigation={(access) => (
          <BuildAccessContext value={access}>
            <ClearHistoryContext
              value={
                <LocalDataControls themeCookie={themeCookie} searchesOnly />
              }
            >
              <SearchAccessContext value={<GlobalSearch />}>
                <DesktopScopeContext value={renderDesktopScope}>
                  {children}
                </DesktopScopeContext>
              </SearchAccessContext>
            </ClearHistoryContext>
          </BuildAccessContext>
        )}
      />
    </GlobalSearchContext>
  );
}

function renderDesktopScope(content: ReactNode) {
  return (
    <Suspense fallback={null}>
      <DesktopNavigation>{content}</DesktopNavigation>
    </Suspense>
  );
}

function DesktopNavigation({ children }: BuildDevelopmentProviderProps) {
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <DesktopAccessContext value={desktopNavigation(pathname, params)}>
      {children}
    </DesktopAccessContext>
  );
}
