// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { savedDiskBuild } from "../../mocks/build";
import { buildKey } from "./storage";
import { searchesKey } from "@/lib/search-storage-keys";
import { prepareRemoval, removeLocalData } from "./local-data";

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
  localStorage.setItem("kurotech.search.view.v1", "list");
  sessionStorage.setItem("kurotech.search.selection.v1", "teste");
  sessionStorage.setItem("kurotech.search.return.v1", "teste");
  const pending = prepareRemoval("all");
  expect(pending.recovery).toBeDefined();
  expect(await removeLocalData(pending, "theme")).toBe("removed");
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(1);
  expect(sessionStorage.getItem("kurotech:guided:v10:abc")).toBe("manter");
  expect(document.cookie).not.toContain("theme=");
});
it("sem trava não apaga uma edição gravada durante a limpeza da sessão", async () => {
  const saved = savedDiskBuild();
  localStorage.setItem(buildKey, JSON.stringify(saved));
  const next = JSON.stringify({ ...saved, editRevision: 2 });
  sessionStorage.setItem("kurotech:guided:v1:abc", "teste");
  const pending = prepareRemoval("all");
  const remove = Storage.prototype.removeItem;
  const hook = vi
    .spyOn(Storage.prototype, "removeItem")
    .mockImplementation(function (this: Storage, key) {
      if (this === sessionStorage) localStorage.setItem(buildKey, next);
      remove.call(this, key);
    });
  const result = await removeLocalData(pending, "theme");
  hook.mockRestore();
  expect(localStorage.getItem(buildKey)).toBe(next);
  expect(result).toBe("changed");
});
