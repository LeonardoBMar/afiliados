import type { Page } from "@playwright/test";

export async function compare(page: Page, scenario: string) {
  await page.goto(
    "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500&guiadoCenario=" +
      scenario,
  );
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await page.getByRole("button", { name: "Ver ofertas das peças" }).click();
  const offers = page.getByRole("region", { name: "Ofertas das peças" });
  return {
    offers,
    exit: offers
      .getByRole("article", { name: /SSD NVMe/ })
      .getByRole("button", { name: /Ir para Loja A.*nova aba/ }),
  };
}
