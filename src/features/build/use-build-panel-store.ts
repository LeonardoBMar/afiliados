"use client";

import { useState, useSyncExternalStore } from "react";
import { openBuildStore } from "./local-store";
import type { BuildSnapshot, ReadBuild } from "./local-store";

const initial: BuildSnapshot = {
  build: { formatVersion: 1, editRevision: 0, items: [] },
  prices: { status: "empty" },
};

function createSubscription(read: ReadBuild) {
  let store: ReturnType<typeof openBuildStore> | undefined;
  return {
    subscribe(onChange: () => void) {
      store = openBuildStore(read);
      const unsubscribe = store.subscribe(onChange);
      onChange();
      return () => {
        unsubscribe();
        store?.close();
        store = undefined;
      };
    },
    getSnapshot() {
      return store?.getSnapshot() ?? initial;
    },
    getServerSnapshot() {
      return initial;
    },
    getStore() {
      return store;
    },
  };
}

export function useBuildPanelStore(read: ReadBuild) {
  const [source] = useState(() => createSubscription(read));
  return {
    snapshot: useSyncExternalStore(
      source.subscribe,
      source.getSnapshot,
      source.getServerSnapshot,
    ),
    getStore: source.getStore,
  };
}
