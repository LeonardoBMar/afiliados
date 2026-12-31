import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
function headerControls(page: Page) {
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const brand = navigation.getByRole("link", { name: "KuroTech BR" });
  const build = navigation.getByRole("button", { name: "Montar PC" });
  const guided = navigation.getByRole("link", { name: "Modo Guiado" });
  return { navigation, brand, build, guided };
}

test("Montar PC abre por clique, Enter e Espaço e devolve o foco ao fechar com Escape", async ({
  page,
}) => {
  await page.goto("/design-system");

  const { navigation, brand, build, guided } = headerControls(page);

  await expect(
    page
      .getByRole("navigation", { name: "Catálogo" })
      .getByRole("link", { name: "Cabeçalho" }),
  ).toHaveAttribute("href", "#cabecalho-desktop");
  await build.hover();
  await expect(build).toHaveAttribute("aria-expanded", "false");
  await expect(guided).toBeHidden();

  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(build).toBeFocused();
  await expect(build).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(build).toHaveAttribute("aria-expanded", "true");
  await expect(navigation.getByRole("list")).toHaveCSS(
    "transition-duration",
    "0.22s",
  );
  await page.keyboard.press("Tab");
  await expect(guided).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(build).toHaveAttribute("aria-expanded", "false");
  await expect(build).toBeFocused();

  await page.keyboard.press("Space");
  await expect(guided).toBeVisible();
  await page.getByRole("heading", { name: "Cabeçalho" }).click();
  await expect(guided).toBeHidden();

  await build.click();
  await expect(guided).toBeVisible();
  await build.click();
  await expect(guided).toBeHidden();

  await build.click();
  await guided.click();
  await page.goBack();
  await expect(page).toHaveURL("/design-system");
  await expect(page.getByRole("region", { name: "Cabeçalho" })).toBeFocused();
});

test("a seção ativa acompanha a escolha de um modo e o histórico do navegador", async ({
  page,
}) => {
  await page.goto("/design-system#cabecalho-desktop");

  const { navigation, brand, build, guided } = headerControls(page);

  await expect(brand).toHaveAttribute("aria-current", "location");
  await build.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(guided).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/design-system#demo-modo-guiado");
  await expect(
    page.getByRole("heading", { name: "Modo Guiado" }),
  ).toBeFocused();
  await expect(build).toHaveAttribute("aria-expanded", "false");
  await expect(build).toHaveAttribute("aria-current", "location");

  await build.click();
  await expect(guided).toHaveAttribute("aria-current", "location");
  await page.keyboard.press("Escape");
  await page.goBack();
  await expect(page).toHaveURL("/design-system#cabecalho-desktop");
  await expect(brand).toHaveAttribute("aria-current", "location");
  await expect(build).not.toHaveAttribute("aria-current");
  await expect(page.getByRole("region", { name: "Cabeçalho" })).toBeFocused();

  await page.goForward();
  await expect(build).toHaveAttribute("aria-current", "location");
  await expect(
    page.getByRole("heading", { name: "Modo Guiado" }),
  ).toBeFocused();
  await build.click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(
    navigation.getByRole("link", { name: "Modo Bancada" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Modo Bancada" }),
  ).toBeFocused();
  await expect(build).toHaveAttribute("aria-expanded", "false");
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Modo Guiado" }),
  ).toBeFocused();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Modo Bancada" }),
  ).toBeFocused();
  await page.reload();
  await expect(build).toHaveAttribute("aria-current", "location");
});

test("o catálogo oferece todos os destinos simulados em uma área de 1024 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/design-system#cabecalho-desktop");

  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const light = navigation.getByRole("button", {
    name: "Alabaster, tema claro",
  });
  await light.click();
  await expect(light).toHaveAttribute("aria-pressed", "true");

  for (const destination of [
    { label: "Periféricos", hash: "#demo-perifericos" },
    { label: "Radar de Ofertas", hash: "#demo-radar" },
    { label: "Buscar peças", hash: "#demo-busca" },
  ]) {
    const link = navigation.getByRole("link", { name: destination.label });
    await expect(link).toHaveAttribute("href", destination.hash);
    await link.click();
    await expect(page).toHaveURL(`/design-system${destination.hash}`);
    await expect(link).toHaveAttribute("aria-current", "location");
    await expect(
      page.getByRole("heading", { name: destination.label, exact: true }),
    ).toBeFocused();
  }

  const build = navigation.getByRole("button", {
    name: "Minha Build 1 modelo",
  });
  await build.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "Minha Build" });
  await expect(panel).toBeVisible();
  const close = panel.getByRole("button", { name: "Fechar montagem de teste" });
  await expect(close).toBeFocused();
  for (const key of ["Shift+Tab", "Tab"]) {
    await page.keyboard.press(key);
    await expect(close).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(build).toBeFocused();
  await expect(page).toHaveURL("/design-system#demo-busca");
  const brand = navigation.getByRole("link", { name: "KuroTech BR" });
  await page.goBack();
  await expect(
    page.getByRole("heading", { name: "Radar de Ofertas", exact: true }),
  ).toBeFocused();
  await page.goForward();
  await expect(
    page.getByRole("heading", { name: "Buscar peças", exact: true }),
  ).toBeFocused();
  await brand.click();
  await expect(page).toHaveURL("/design-system#cabecalho-desktop");
  await expect(brand).toHaveAttribute("aria-current", "location");

  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("a contagem do cabeçalho usa modelos distintos e limita o indicador", async ({
  page,
}) => {
  await page.goto("/design-system#cabecalho-desktop");
  const navigation = page.getByRole("navigation", {
    name: "Navegação principal",
  });
  const sizes = page.getByRole("combobox", {
    name: "Modelos na montagem de teste",
  });
  for (const [count, badge] of [
    [0, ""],
    [1, "1"],
    [99, "99"],
    [100, "99+"],
  ] as const) {
    await sizes.selectOption(String(count));
    const name = count
      ? `Minha Build ${badge} ${count === 1 ? "modelo" : "modelos"}`
      : "Minha Build";
    await expect(
      navigation.getByRole("button", { name, exact: true }),
    ).toHaveText(badge ? "Minha Build " + badge : "Minha Build");
  }
  const report = await new AxeBuilder({ page })
    .include("#cabecalho-desktop")
    .withRules(["label-content-name-mismatch"])
    .analyze();
  expect(report.violations).toEqual([]);
});

test("Montar PC e Ofertas indicam a seção atual na cápsula e no menu móvel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/");
  const { navigation, brand, build } = headerControls(page);
  await expect(brand).toHaveAttribute("aria-current", "page");
  await brand.focus();
  for (const control of [
    build,
    navigation.getByRole("link", { name: "Periféricos" }),
    navigation.getByRole("link", { name: "Ofertas", exact: true }),
    navigation.getByRole("button", { name: /tema escuro/ }),
    navigation.getByRole("button", { name: /tema claro/ }),
    navigation.getByRole("button", { name: "Buscar peça...", exact: true }),
    navigation.getByRole("button", { name: "Minha Build", exact: true }),
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
  await build.press("Enter");
  const desktops = navigation.getByRole("link", { name: "PCs montados" });
  await expect(desktops).toHaveAccessibleDescription(
    "Compare computadores completos",
  );
  await desktops.click();
  await expect(page).toHaveURL("/busca?categoria=computador");
  await expect(build).toHaveAttribute("aria-current", "location");
  await expect(build).toHaveAttribute("aria-expanded", "false");
  await page.reload();
  await expect(build).toHaveAttribute("aria-current", "location");
  await page.setViewportSize({ width: 320, height: 720 });
  const open = navigation.getByRole("button", { name: "Abrir menu" });
  await open.click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(
    drawer.getByRole("link", { name: "PCs montados" }),
  ).toHaveAttribute("aria-current", "location");
  await drawer.getByRole("link", { name: "Ofertas", exact: true }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL("/busca?ofertas=1");
  await open.click();
  await expect(
    drawer.getByRole("link", { name: "Ofertas", exact: true }),
  ).toHaveAttribute("aria-current", "location");
  await expect(
    drawer.getByRole("link", { name: "PCs montados" }),
  ).not.toHaveAttribute("aria-current");
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(build).not.toHaveAttribute("aria-current");
  await expect(
    navigation.getByRole("link", { name: "Ofertas", exact: true }),
  ).toHaveAttribute("aria-current", "location");
  await page.goBack();
  await expect(build).toHaveAttribute("aria-current", "location");
});
