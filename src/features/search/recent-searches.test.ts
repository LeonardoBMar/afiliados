// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { readRecent, rememberSearch } from "./recent-searches";
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it("mantém as cinco consultas distintas mais recentes e ignora termos vazios", () => {
  for (const q of [
    "antiga",
    "RTX4060",
    "SSD",
    "ram",
    "mouse",
    "teclado",
    " RTX 4060 ",
    " ",
  ])
    rememberSearch(q);
  expect(readRecent()).toEqual(["RTX 4060", "teclado", "mouse", "ram", "SSD"]);
});
it("ignora histórico corrompido e tolera armazenamento bloqueado", () => {
  const key = "kurotech:recent-searches";
  for (const value of ["{", "[123]", '[""]']) {
    localStorage.setItem(key, value);
    expect(readRecent()).toEqual([]);
  }
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("bloqueado");
  });
  expect(() => rememberSearch("SSD")).not.toThrow();
  expect(readRecent()).toEqual([]);
});
