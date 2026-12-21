import { expect, test } from "@playwright/test";
test("a busca simulada e suas sugestões ficam fora do build público", async ({
  request,
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Buscar peça..." }),
  ).toHaveCount(0);
  await expect(page.getByRole("search")).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const path of [
    "/api/busca/filtros?q=mouse",
    "/busca?q=mouse",
    "/busca?ofertas=1",
    "/api/busca/sugestoes?q=mouse",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.text()).not.toContain("Vector M2");
  }
});
