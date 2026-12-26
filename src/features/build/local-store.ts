import { coordinatedEditor, sameSnapshot } from "./coordination";
import { connect, exclusive, watchStorage } from "./storage";
import { recordSchema } from "./stored-record";
import type { Command, Context } from "./coordination";
import type { createBuildEditor } from "./operations";
import type { readBuildPrices } from "./pricing";
import type { Build } from "./schemas";
import type { Disk } from "./storage";
type SelectionSave = {
  valid: () => boolean;
  committed: () => void;
  conflict: () => void;
};
type Prices = Awaited<ReturnType<typeof readBuildPrices>>;
export type BuildSnapshot = {
  build: Build;
  prices: Prices | { status: "loading" };
  warning?: string;
  recovery?: string;
  pending?: Command;
};
export type ReadBuild = (
  build: Build,
  previous: { modelId: string; selection: null }[],
) => Promise<Prices>;

function pendingSelections(build: Build, pending: string[] = []) {
  return build.items.flatMap((item) =>
    item.mode === "buy" && !item.offerId && pending.includes(item.modelId)
      ? [{ modelId: item.modelId, selection: null }]
      : [],
  );
}

function createView(read: ReadBuild, storage: ReturnType<typeof connect>) {
  const listeners = new Set<() => void>();
  let snapshot: BuildSnapshot = {
    build: storage.build,
    prices: { status: "empty" },
  };
  function publish(next: BuildSnapshot) {
    snapshot = next;
    for (const listener of listeners) listener();
  }
  async function review() {
    const build = storage.build;
    const { lost, ...details } = storage.details();
    const request: BuildSnapshot = {
      build,
      ...details,
      prices: build.items.length ? { status: "loading" } : { status: "empty" },
    };
    publish(request);
    if (!build.items.length) return;
    let prices: Prices;
    try {
      prices = await read(build, pendingSelections(build, lost));
    } catch {
      prices = { status: "unavailable" };
    }
    if (snapshot === request) publish({ ...request, prices });
  }
  return {
    refresh: review,
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function openBuildStore(
  read: ReadBuild,
  access: () => Disk = () => window.localStorage,
) {
  const storage = connect(access);
  const view = createView(read, storage);
  const transaction = createTransaction(storage, view);
  const editor = coordinatedEditor(transaction, () => storage.build);
  function refresh(notice?: string | null) {
    storage.reload(notice);
    return view.refresh();
  }
  return {
    ...view,
    editor,
    ready: view.refresh(),
    refresh,
    close: watchStorage(refresh),
    cancelPending() {
      storage.dismiss();
      return refresh();
    },
    resume(context: Context) {
      const command = storage.details().pending;
      if (command) return editor(context)(command, storage.build, true);
    },
    undoEdit(
      undo: Extract<
        ReturnType<ReturnType<typeof createBuildEditor>>,
        { status: "applied" }
      >["undo"],
    ) {
      return transaction(undo);
    },
    save(
      input: unknown,
      base = storage.implicitBase(),
      selection?: SelectionSave,
    ) {
      const build = recordSchema.parse(input);
      return transaction(
        (current) =>
          (selection?.valid() ?? true) &&
          sameSnapshot(current, base) &&
          (storage.details().warning ||
            build.editRevision === current.editRevision + 1)
            ? { status: "applied", build }
            : { status: "stale", build: current },
        undefined,
        undefined,
        selection,
      );
    },
  };
}
function createTransaction(
  storage: ReturnType<typeof connect>,
  view: ReturnType<typeof createView>,
) {
  async function transaction<T extends { status: string; build: Build }>(
    plan: (current: Build) => T,
    command?: Command,
    resuming?: Command,
    selection?: SelectionSave,
  ) {
    const result = await exclusive(() => {
      const current = storage.reload();
      const pending = storage.details().pending;
      if (pending !== resuming)
        return { status: "conflict", build: current } as const;
      const result = plan(current);
      if (
        pending &&
        ["cancelled", "existing", "unchanged"].includes(result.status)
      )
        storage.dismiss();
      if (result.status === "applied" || result.status === "undone") {
        if (!storage.write(result.build, command)) {
          return { status: "conflict", build: storage.build } as const;
        }
        selection?.committed();
      }
      return result;
    });
    if (result.status !== "applied" && selection?.valid()) selection.conflict();
    // Cancelar não grava a montagem. A leitura publica o estado atual e
    // descarta respostas antigas sem prender o diálogo à consulta de preços.
    const refresh = view.refresh();
    if (
      result.status !== "cancelled" &&
      !(command?.type === "import" && result.status === "applied")
    )
      await refresh;
    return result;
  }
  return transaction;
}
