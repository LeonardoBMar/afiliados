// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { savedDiskBuild } from "../../mocks/build";
import { buildKey } from "./storage";
import { prepareRemoval, removeLocalData, searchesKey } from "./local-data";

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.cookie = "theme=; Path=/; Max-Age=0";
});

it.each(["build", "all"] as const)(
  "pede revisão se outra aba alterar a montagem antes de limpar %s",
  async (scope) => {
    localStorage.setItem(buildKey, JSON.stringify(savedDiskBuild()));
    localStorage.setItem(searchesKey, "[]");
    const pending = prepareRemoval(scope);
    expect(pending.count).toBe(1);
    const next = JSON.stringify({ ...savedDiskBuild(), editRevision: 2 });
    localStorage.setItem(buildKey, next);
    expect(await removeLocalData(pending, "theme")).toBe("changed");
    expect(localStorage.getItem(buildKey)).toBe(next);
    expect(localStorage.getItem(searchesKey)).toBe("[]");
  },
);

it("não descarta buscas inseridas enquanto a limpeza aguarda confirmação", async () => {
  const pending = prepareRemoval("searches");
  localStorage.setItem(searchesKey, "teste");
  expect(await removeLocalData(pending, "theme")).toBe("changed");
  expect(localStorage.getItem(searchesKey)).toBe("teste");
});

it("limpa só chaves conhecidas e a preferência de tema", async () => {
  document.cookie = "theme=light; Path=/";
  localStorage.setItem(buildKey, "{");
  localStorage.setItem(searchesKey, "teste");
  sessionStorage.setItem("kurotech:pending-guided-metrics:abc", "teste");
  sessionStorage.setItem("kurotech:guided:v1:abc", "teste");
  sessionStorage.setItem("kurotech:guided:v10:abc", "manter");
  const pending = prepareRemoval("all");
  expect(pending.recovery).toBeDefined();
  expect(await removeLocalData(pending, "theme")).toBe("removed");
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(1);
  expect(sessionStorage.getItem("kurotech:guided:v10:abc")).toBe("manter");
  expect(document.cookie).not.toContain("theme=");
});
