import type { Build } from "./schemas";
import type { readBuildPrices } from "./pricing";
import { recordSchema, restoreBuild } from "./stored-record";

const key = "kurotech:minha-build";
type Prices = Awaited<ReturnType<typeof readBuildPrices>>;
type Disk = Pick<Storage, "getItem" | "setItem">;
type Snapshot = {
  build: Build;
  prices: Prices | { status: "loading" };
  warning?: string;
  recovery?: string;
};

function load(access: () => Disk) {
  try {
    const disk = access();
    const restored = restoreBuild(disk.getItem(key));
    return { ...restored, disk: restored.recovery ? undefined : disk };
  } catch {
    return { ...restoreBuild(null), disk: undefined };
  }
}

function pendingSelections(build: Build, pending: string[] = []) {
  return build.items.flatMap((item) =>
    item.mode === "buy" && !item.offerId && pending.includes(item.modelId)
      ? [{ modelId: item.modelId, selection: null }]
      : [],
  );
}
export function openBuildStore(
  read: (
    build: Build,
    previous: { modelId: string; selection: null }[],
  ) => Promise<Prices>,
  access: () => Disk = () => window.localStorage,
) {
  const restored = load(access);
  let disk = restored.disk;
  const listeners = new Set<() => void>();
  let snapshot: Snapshot = {
    build: restored.build,
    prices: { status: "empty" },
  };

  function publish(next: Snapshot) {
    snapshot = next;
    for (const listener of listeners) listener();
  }

  async function review(build: Build) {
    const request: Snapshot = {
      build,
      recovery: restored.recovery,
      warning: disk
        ? undefined
        : "Sua build ficará disponível apenas enquanto esta página estiver aberta",
      prices: build.items.length ? { status: "loading" } : { status: "empty" },
    };
    publish(request);
    if (!build.items.length) return;
    let prices: Prices;
    try {
      prices = await read(build, pendingSelections(build, restored.pending));
    } catch {
      prices = { status: "unavailable" };
    }
    // Uma edição ou nova consulta pode ter substituído esta leitura.
    if (snapshot === request) publish({ ...request, prices });
  }
  return {
    ready: review(snapshot.build),
    refresh: () => review(snapshot.build),
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    save(input: unknown) {
      const build = recordSchema.parse(input);
      try {
        disk?.setItem(key, JSON.stringify(build));
      } catch {
        disk = undefined;
      }
      return review(build);
    },
  };
}
