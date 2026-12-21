import {
  guidedSessionPrefix,
  pendingMetricsPrefix,
} from "@/lib/guided-storage-keys";
import {
  returnKey,
  searchesKey,
  searchMetricsKey,
  selectionKey,
  viewKey,
} from "@/lib/search-storage-keys";
import { countBuildModels } from "./schemas";
import { buildKey, exclusive } from "./storage";
import { restoreBuild } from "./stored-record";

export type Scope = "build" | "searches" | "all";

export function prepareRemoval(scope: Scope) {
  const build = scope === "searches" ? null : localStorage.getItem(buildKey);
  const searches = scope === "build" ? null : localStorage.getItem(searchesKey);
  const { build: restored, recovery } = restoreBuild(build);
  return {
    scope,
    build,
    searches,
    count: countBuildModels(restored),
    recovery,
  };
}
export type Removal = ReturnType<typeof prepareRemoval>;

function clearSession() {
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const name = sessionStorage.key(i);
    if (
      name === searchMetricsKey ||
      name === selectionKey ||
      name === returnKey ||
      name?.startsWith(guidedSessionPrefix) ||
      name?.startsWith(pendingMetricsPrefix)
    )
      sessionStorage.removeItem(name);
  }
}

function removeUnchanged(key: string, expected: string | null) {
  if (localStorage.getItem(key) !== expected) return false;
  if (expected !== null) localStorage.removeItem(key);
  return localStorage.getItem(key) === null;
}

export function removeLocalData(request: Removal, themeCookie: string) {
  return exclusive(() => {
    const current = prepareRemoval(request.scope);
    if (
      current.build !== request.build ||
      current.searches !== request.searches
    )
      return "changed";
    if (request.scope === "all") {
      clearSession();
      localStorage.removeItem(viewKey);
      document.cookie = `${themeCookie}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
    if (
      request.scope !== "build" &&
      !removeUnchanged(searchesKey, request.searches)
    )
      return "changed";
    if (
      request.scope !== "searches" &&
      !removeUnchanged(buildKey, request.build)
    )
      return "changed";
    return "removed";
  });
}
