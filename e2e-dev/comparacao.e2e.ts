import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { savedDiskBuild } from "../src/mocks/build";
test(
  "compara duas placas e volta para a mesma busca sem editar a montagem",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(
      (build) =>
        localStorage.setItem("kurotech:minha-build", JSON.stringify(build)),
      savedDiskBuild(),
    );
    await page.goto("/busca?q=RTX4060");
    const url = page.url();
    const readBuild = () =>
      page.evaluate(() => localStorage.getItem("kurotech:minha-build"));
    const before = await readBuild();
    expect(before).toContain("ssd");
    const choices = page.getByRole("checkbox", { name: /Comparar/ });
    await expect(choices).toHaveCount(2, { timeout: 4000 });
    await choices.first().check();
    await choices.last().check();
    const compare = page.getByRole("button", { name: "Comparar", exact: true });
    await compare.focus();
    const top = await page.evaluate(() => scrollY);
    await compare.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Comparar modelos" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("columnheader")).toHaveCount(3);
    await expect(dialog).toContainText("1.849");
    await expect(dialog).toContainText("1.875");
    await expect(dialog).toContainText("Não verificada");
    await expect(dialog).toContainText("Diferença");
    expect(
      (
        await new AxeBuilder({ page })
          .include("dialog[open]")
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.goBack();
    await expect(dialog).not.toBeVisible();
    await expect(compare).toBeFocused();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
    await expect(page).toHaveURL(url);
    await compare.click();
    await page.keyboard.press("Escape");
    await expect(compare).toBeFocused();
    const remove = page.getByRole("button", { name: /Remover GeForce/ });
    await remove.first().press("Enter");
    await expect(remove).toBeFocused();
    await page.getByRole("button", { name: "Limpar comparação" }).click();
    await expect(choices.last()).toBeFocused();
    expect(await readBuild()).toBe(before);
  },
);

test("retorna dos detalhes pela imagem ao card com os modelos selecionados", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060");
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("link")
    .first()
    .locator("img")
    .click();
  await expect(page).toHaveURL(/\/produto\/gpu-4060\?retorno=/);
  await page.goBack();
  await expect(
    page.getByRole("article").first().getByRole("link"),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Comparar", exact: true }),
  ).toBeEnabled();
  await expect(choices.first()).toBeChecked();
  await expect(choices.last()).toBeChecked();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await page.getByRole("dialog").getByRole("link").last().focus();
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );
  await expect(
    page.getByRole("article").last().getByRole("link"),
  ).toBeFocused();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
test("devolve o foco a Comparar ao fechar após voltar pelo link de detalhes", async ({
  page,
}) => {
  await page.goto("/busca?q=RTX4060");
  const choices = page.getByRole("checkbox", { name: /Comparar/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const compare = page.getByRole("button", { name: "Comparar", exact: true });
  await page.getByRole("dialog").getByRole("link").first().click();
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(compare).toBeEnabled();
  await compare.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Fechar comparação" })
    .click();
  await expect(compare).toBeFocused();
});

test("compara quatro PCs pelo teclado, troca a oferta e preserva seleção e montagem no detalhe", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const build = JSON.stringify(savedDiskBuild());
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("montagem-inicial")) return;
    localStorage.setItem("kurotech:minha-build", value);
    sessionStorage.setItem("montagem-inicial", "1");
  }, build);
  const readBuild = () =>
    page.evaluate(() => localStorage.getItem("kurotech:minha-build"));
  const url = "/busca?categoria=computador&cenario=comparacao";
  await page.goto(url);
  const card = (slug: string) =>
    page.getByRole("article").filter({
      has: page.locator(`a[href="/produto/${slug}"]`),
    });
  const choice = (slug: string) =>
    card(slug).getByRole("checkbox", { name: /Comparar/ });
  for (const slug of ["atlas-g", "atlas-g-flex", "atlas-home", "atlas-pro"])
    await choice(slug).press("Space");
  await choice("atlas-plus").press("Space");
  const bar = page.getByRole("region", { name: "Comparação de modelos" });
  await expect(bar.getByRole("alert")).toContainText(
    "Compare até quatro modelos",
  );
  await expect(choice("atlas-plus")).not.toBeChecked();
  await bar.getByRole("button", { name: /Remover Atlas Home/ }).press("Enter");
  await expect(
    bar.getByRole("button", { name: /^Remover Atlas G (?!Flex)/ }),
  ).toBeFocused();
  await choice("atlas-plus").press("Space");
  await bar
    .getByRole("button", { name: "Comparar", exact: true })
    .press("Enter");

  const dialog = page.getByRole("dialog", { name: "Comparar modelos" });
  await expect(dialog.getByRole("columnheader")).toContainText([
    "Modelo",
    "Atlas G",
    "Atlas G Flex",
    "Atlas Pro",
    "Atlas Plus",
  ]);
  const row = (label: string) =>
    dialog
      .getByRole("row")
      .filter({ has: page.getByRole("rowheader", { name: label }) });
  const atlas = (label: string) => row(label).getByRole("cell").first();
  await expect(row("Memória RAM").getByRole("rowheader")).toContainText(
    "Diferença",
  );
  await expect(row("Memória RAM").getByRole("cell").last()).toContainText(
    "2 × Flux D32",
  );
  await expect(row("Revisão").getByRole("rowheader")).toContainText(
    "Diferença",
  );
  await expect(row("Wi-Fi").getByRole("cell").last()).toHaveText(
    "Desconhecido",
  );
  await expect(row("Preço no PIX").getByRole("cell").last()).toContainText(
    "Preço pendente",
  );
  const offer = dialog.getByRole("combobox", {
    name: "Oferta de Atlas G",
    exact: true,
  });
  await expect(offer).toHaveValue("oferta-atlas-g-orbital");
  await expect(atlas("Preço no PIX")).toContainText("4.490,00");
  await expect(atlas("Entrega")).toContainText("Montado sem sistema");
  await expect(atlas("Vendedor")).toContainText("Parceiro Orbital");
  await offer.focus();
  await offer.press("ArrowDown");
  await expect(offer).toHaveValue("oferta-atlas-g");
  await expect(offer).toBeFocused();
  await expect(offer).toBeInViewport();
  await expect
    .poll(async () => {
      const header = await row("Oferta")
        .getByRole("rowheader")
        .first()
        .boundingBox();
      const control = await offer.boundingBox();
      return (
        header &&
        control &&
        control.x >= header.x + header.width &&
        control.x + control.width <= 320
      );
    })
    .toBe(true);
  await expect(atlas("Preço no PIX")).toContainText("4.750,00");
  await expect(atlas("Vendedor")).toContainText("Loja A");
  await expect(atlas("Entrega")).toContainText("Montado e configurado");
  await expect(atlas("Sistema operacional")).toContainText("Windows 11 Home");
  await expect(atlas("Garantia")).toContainText("12 meses");
  await offer.press("ArrowDown");
  await expect(offer).toHaveValue("oferta-atlas-g-loja-b");
  await expect(atlas("Preço no PIX")).toContainText("4.890,00");
  await expect(atlas("Entrega")).toContainText("Montagem parcial");
  await expect(atlas("Vendedor")).toContainText("Loja B");
  await expect(atlas("Garantia")).toHaveText("Desconhecido");
  await expect(row("Preço no PIX").getByRole("cell").last()).toContainText(
    "Preço pendente",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  expect(await readBuild()).toBe(build);

  await dialog
    .getByRole("link", { name: "Atlas G", exact: true })
    .press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Atlas G");
  expect(await readBuild()).toBe(build);
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(card("atlas-g").getByRole("link")).toBeFocused();
  for (const slug of ["atlas-g", "atlas-g-flex", "atlas-pro", "atlas-plus"])
    await expect(choice(slug)).toBeChecked();
  await expect(choice("atlas-home")).not.toBeChecked();
  expect(await readBuild()).toBe(build);
});

test("mantém o seletor da última coluna visível ao estreitar a comparação", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("/busca?categoria=computador&cenario=comparacao");
  for (const slug of ["atlas-pro", "atlas-plus", "atlas-g-flex", "atlas-g"]) {
    await page
      .getByRole("article")
      .filter({ has: page.locator(`a[href="/produto/${slug}"]`) })
      .getByRole("checkbox")
      .check();
  }
  await page.getByRole("button", { name: "Comparar", exact: true }).click();
  const offer = page.getByRole("combobox", { name: "Oferta de Atlas G" });
  await offer.focus();
  await page.setViewportSize({ width: 320, height: 760 });
  await expect(offer).toBeFocused();
  await expect(offer).toBeInViewport({ ratio: 1 });
});

test("compara teclados e confere variante, vendedor e perda da oferta filtrada", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/busca?categoria=keyboard&loja=orbital");
  const choices = page.getByRole("checkbox", { name: /Comparar Axis/ });
  await choices.first().press("Space");
  await choices.last().press("Space");
  await page
    .getByRole("button", { name: "Comparar", exact: true })
    .press("Enter");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Axis K75 TKL Wireless" })
    .press("Enter");
  const offers = page.getByRole("region", { name: "Ofertas" });
  const first = offers.getByRole("group").first();
  await expect(first).toContainText("Oferta da busca");
  await expect(first).toContainText("629,90");
  await expect(first).toContainText("Parceiro Orbital");
  await expect(
    page.getByRole("radio", { name: /Parceiro Orbital/ }),
  ).toBeChecked();
  const details = page.getByRole("region", { name: "Ficha técnica" });
  await expect(details).toContainText("Tátil");
  const origin = new URL(page.url());
  await page
    .getByRole("link", { name: /Axis K75 TKL Wireless/ })
    .press("Enter");
  await expect(page).toHaveURL(origin.href);
  await page.getByRole("link", { name: /Axis K75 Mecânico/ }).press("Enter");
  await expect(details).toContainText("Magnético");
  await expect(first).toContainText("579,90");
  await expect(first).toContainText("Vendido e entregue por Orbital Hardware");
  await page.goBack();
  await expect(first).toContainText("629,90");
  await expect(
    page.getByRole("radio", { name: /Parceiro Orbital/ }),
  ).toBeChecked();
  origin.searchParams.set("cenario", "atual-vendedor");
  await page.getByRole("link", { name: /Axis K75 Mecânico/ }).click();
  await expect(details).toContainText("Magnético");
  await page.getByRole("link", { name: /Axis K75 TKL Wireless/ }).click();
  await expect(first).toContainText("Parceiro Orbital");
  await expect(first).toContainText("629,90");
  await page.goto(origin.href);
  await expect(offers).toContainText(
    "A oferta da busca não está mais disponível",
  );
  await expect(offers.getByText(/Oferta da busca ·/)).toHaveCount(0);
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await page.getByRole("link", { name: /Axis K75 TKL Wireless/ }).click();
  await expect(page).toHaveURL(origin.href);
  await expect(offers).toContainText(
    "A oferta da busca não está mais disponível",
  );
  await page.getByRole("link", { name: "Voltar à busca" }).click();
  await expect(choices.first()).toBeChecked();
  await expect(choices.last()).toBeChecked();
});

test("mantém dois mouses ao filtrar por loja e peso, inclusive ao voltar da ficha", async ({
  page,
}) => {
  await page.goto("/busca?categoria=mouse");
  const choices = page.getByRole("checkbox", { name: /Comparar Vector/ });
  await choices.first().check();
  await choices.last().check();
  await page.getByRole("link", { name: /^Orbital Hardware/ }).click();
  await expect(page).toHaveURL(/loja=orbital/);
  await expect(choices.first()).toBeChecked();
  await expect(choices.last()).toBeChecked();
  await page.getByRole("link", { name: /^74 g/ }).click();
  await expect(choices).toHaveCount(1);
  const compare = page.getByRole("button", { name: "Comparar", exact: true });
  await compare.click();
  const dialog = page.getByRole("dialog", { name: "Comparar modelos" });
  await expect(
    dialog.getByRole("row", { name: /Peso Diferença/ }).getByRole("cell"),
  ).toHaveText(["58 g", "74 g"]);
  await expect(
    dialog.getByRole("row", { name: /Preço no PIX/ }).getByRole("cell"),
  ).toContainText(["279,90", "265,00"]);
  await dialog.getByRole("link", { name: "Vector M2 Wireless" }).click();
  const first = page
    .getByRole("region", { name: "Ofertas" })
    .getByRole("group")
    .first();
  await expect(first).toContainText("Oferta da busca");
  await expect(first).toContainText("279,90");
  await expect(first).toContainText("Parceiro Orbital");
  await page.goBack();
  await expect(choices).toHaveCount(1);
  await expect(compare).toBeFocused();
  await compare.click();
  await expect(dialog.getByRole("link")).toHaveCount(2);
  await dialog.getByRole("link", { name: "Vector M2 Wireless" }).focus();
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );
  await expect(compare).toBeFocused();
  await page.getByRole("button", { name: "Limpar comparação" }).click();
  await expect(choices).toBeFocused();
  await expect(choices).not.toBeChecked();
});
