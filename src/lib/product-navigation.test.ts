// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import {
  productReturn,
  productUrl,
  rememberProduct,
  returnIdSchema,
} from "./product-navigation";
import { returnKey } from "./search-storage-keys";
afterEach(() => sessionStorage.clear());
it("mantém a origem por aba entre variantes, sem enviar a consulta no link", () => {
  const href = rememberProduct("ssd", "/busca?pagina=2&q=ssd");
  const id = returnIdSchema.parse(
    new URL(href, location.origin).searchParams.get("retorno"),
  );
  expect(href).not.toContain("pagina");
  expect(productUrl("ssd-2", undefined, id)).toBe(
    `/produto/ssd-2?retorno=${id}`,
  );
  expect(productReturn(id, ["ssd-2", "ssd"])).toBe(
    "/busca?pagina=2&q=ssd#produto-0-ssd",
  );
  expect(productReturn(id, ["outro"])).toBeUndefined();
  expect(productReturn(crypto.randomUUID(), ["ssd"])).toBeUndefined();
  sessionStorage.clear();
  expect(productReturn(id, ["ssd"])).toBeUndefined();
});
it("descarta retorno adulterado ou incompleto", () => {
  const href = rememberProduct("ssd", "/busca");
  const id = returnIdSchema.parse(
    new URL(href, location.origin).searchParams.get("retorno"),
  );
  const state = JSON.parse(sessionStorage.getItem(returnKey) ?? "null");
  for (const url of [
    "https://example.org",
    "//example.org",
    "/busca/../admin",
    "/busca#outro",
    "/busca?item=ssd",
  ]) {
    sessionStorage.setItem(returnKey, JSON.stringify({ ...state, url }));
    expect(productReturn(id, ["ssd"])).toBeUndefined();
  }
  sessionStorage.setItem(returnKey, "{");
  expect(productReturn(id, ["ssd"])).toBeUndefined();
});
