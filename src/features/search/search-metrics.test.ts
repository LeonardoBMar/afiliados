// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { readSearchMetrics, recordSearchEvent } from "@/lib/search-metrics";
import { searchMetricsKey } from "@/lib/search-storage-keys";
afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});
it("agrega recuperação uma vez, sem texto, identificadores ou tentativas do Guiado", () => {
  sessionStorage.setItem(
    searchMetricsKey,
    JSON.stringify({ text: "dado privado", attempt: "abc" }),
  );
  for (const event of [
    "empty",
    "filter",
    "results",
    "results",
    "detail",
    "addition",
    "comparison",
    "exit",
    "replacement",
  ] as const)
    recordSearchEvent(event);
  expect(readSearchMetrics().counts).toEqual({
    search: 3,
    empty: 1,
    filter: 1,
    recovery: 1,
    detail: 1,
    addition: 1,
    comparison: 1,
    exit: 1,
    replacement: 1,
  });
  expect(sessionStorage.getItem(searchMetricsKey)).not.toMatch(/privado|abc/);
});
it("tolerar bloqueio não impede a navegação", () => {
  vi.stubGlobal("sessionStorage", {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
  });
  expect(() => recordSearchEvent("empty")).not.toThrow();
});

it.each(["{", '{"counts":{"search":-1},"empty":true}'])(
  "recomeça a contagem sem recuperação fictícia ao ler %s",
  (raw) => {
    sessionStorage.setItem(searchMetricsKey, raw);
    expect(readSearchMetrics()).toEqual({ counts: {}, empty: false });
    recordSearchEvent("results");
    expect(readSearchMetrics()).toEqual({
      counts: { search: 1 },
      empty: false,
    });
  },
);
