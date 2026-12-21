import { expect, test } from "@playwright/test";
test("a busca simulada e suas sugestões ficam fora do build público", async ({
  request,
}) => {
  for (const path of [
    "/api/busca/filtros?q=mouse",
    "/busca?q=mouse",
    "/api/busca/sugestoes?q=mouse",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain("Vector M2");
  }
});
