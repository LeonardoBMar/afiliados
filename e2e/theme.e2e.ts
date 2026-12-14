import { expect, test } from "@playwright/test";

test("a Home começa em Obsidian e permite escolher o tema com o teclado", async ({
  page,
}) => {
  await page.goto("/");
  const brand = page
    .getByRole("banner")
    .or(page.getByRole("main"))
    .getByRole("link", { name: "KuroTech BR" });
  await expect(brand).toHaveAttribute("href", "/");
  const dark = page.getByRole("button", { name: "Obsidian, tema escuro" });
  const light = page.getByRole("button", { name: "Alabaster, tema claro" });
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await brand.focus();
  await page.keyboard.press("Tab");
  await expect(dark).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(light).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});

test("Alabaster persiste antes da pintura e após a hidratação, só para quem o escolheu", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  const color = page.locator('meta[name="theme-color"]');
  const dark = page.getByRole("button", { name: /Obsidian/ });
  const light = page.getByRole("button", { name: /Alabaster/ });
  await light.click();
  await expect(color).toHaveAttribute("content", "#FAFAFA");
  const cookie = (await page.context().cookies()).find(
    ({ name }) => name === "kurotech-theme",
  );
  expect(cookie?.value).toBe("light");
  expect(cookie?.expires).toBeGreaterThan(0);

  await page.addInitScript(() => {
    function capture() {
      if (!document.body) {
        requestAnimationFrame(capture);
        return;
      }
      performance.mark("primeiro-quadro", {
        detail: {
          scheme: getComputedStyle(document.documentElement).colorScheme,
          color: document.querySelector<HTMLMetaElement>(
            'meta[name="theme-color"]',
          )?.content,
        },
      });
    }
    requestAnimationFrame(capture);
  });
  // Retenha os módulos externos para impedir que a hidratação mascare um flash.
  let hydrate!: () => void;
  const ready = new Promise<void>((resolve) => {
    hydrate = resolve;
  });
  await page.route("**/*.js*", async (route) => {
    await ready;
    await route.continue();
  });
  try {
    await page.reload({ waitUntil: "commit" });
    await expect(page.getByRole("main")).toBeVisible();
    await page.waitForFunction(
      () => performance.getEntriesByName("primeiro-quadro").length,
    );
    const initial = await page.evaluate(() => {
      const frame = performance.getEntriesByName("primeiro-quadro")[0];
      return frame instanceof PerformanceMark ? frame.detail : null;
    });
    expect(initial).toEqual({ scheme: "light", color: "#FAFAFA" });
    await expect(color).toHaveAttribute("content", "#FAFAFA");
    for (const button of [dark, light]) {
      await expect(button).not.toHaveAttribute("aria-pressed");
      await expect(button).toBeDisabled();
      await expect(button).toHaveCSS("cursor", "not-allowed");
    }
  } finally {
    hydrate();
  }
  await page.waitForLoadState();
  await page.unroute("**/*.js*");
  await expect(dark).toBeEnabled();
  await expect(light).toBeEnabled();
  await expect(dark).toHaveAttribute("aria-pressed", "false");
  await expect(light).toHaveAttribute("aria-pressed", "true");
  await expect(color).toHaveAttribute("content", "#FAFAFA");
  const visitor = await browser.newPage();
  try {
    await visitor.goto(page.url());
    await expect(visitor.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(visitor.locator('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      "#09090B",
    );
  } finally {
    await visitor.close();
  }
  await dark.click();
  await expect(color).toHaveAttribute("content", "#09090B");
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  expect(errors).toEqual([]);
});
