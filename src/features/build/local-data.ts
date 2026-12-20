import {
  guidedSessionPrefix,
  pendingMetricsPrefix,
} from "@/lib/guided-storage-keys";
import { buildKey, exclusive } from "./storage";
import { restoreBuild } from "./stored-record";
import { countBuildModels } from "./schemas";

// Nenhum histórico é gravado antes de M04.
export const searchesKey = "kurotech:recent-searches";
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
      name?.startsWith(guidedSessionPrefix) ||
      name?.startsWith(pendingMetricsPrefix)
    )
      sessionStorage.removeItem(name);
  }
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
      document.cookie = `${themeCookie}=; Path=/; Max-Age=0; SameSite=Lax`;
    }
    if (request.searches !== null) localStorage.removeItem(searchesKey);
    if (request.build !== null) localStorage.removeItem(buildKey);
    return "removed";
  });
}
