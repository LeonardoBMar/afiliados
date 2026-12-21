"use client";
import { useSyncExternalStore } from "react";
export function useHydrated() {
  return useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
}
function subscribeToHydration() {
  return () => {};
}
