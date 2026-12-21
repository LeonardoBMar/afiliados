export const searchMetricsKey = "kurotech.search.metrics.v1";
export const searchesKey = "kurotech:recent-searches";
export const selectionKey = "kurotech.search.selection.v1";
export const viewKey = "kurotech.search.view.v1";
export const returnKey = "kurotech.search.return.v1";

export function subscribeLocalData(refresh: () => void) {
  const controller = new AbortController();
  const { signal } = controller;
  window.addEventListener("storage", refresh, { signal });
  window.addEventListener("local-data-change", refresh, { signal });
  return () => controller.abort();
}
export function notifyLocalData() {
  window.dispatchEvent(new Event("local-data-change"));
}
