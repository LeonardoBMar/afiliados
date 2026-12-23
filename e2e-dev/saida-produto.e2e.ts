import { expect } from "@playwright/test";
import { test } from "./local-commerce";
import type { Page } from "@playwright/test";

const api = "/api/produto/reconferencia";
const quartz = "/produto/quartz-g8";
function buy(page: Page) {
  return page.getByRole("button", { name: /Simular compra/ }).first();
}
async function exits(page: Page) {
  return page.evaluate(
    () =>
      JSON.parse(sessionStorage.getItem("kurotech.search.metrics.v1") ?? "{}")
        .counts?.exit ?? 0,
  );
}
test(
  "abre somente o destino controlado da alternativa, sem alterar a montagem",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto(quartz + "?cenario=marketplace");
    await page.getByText(/Outras ofertas na Orbital/).click();
    const button = page.getByRole("button", {
      name: /Simular compra.*Orbital Hardware.*Orbital Hardware/,
    });
    await expect(button).toHaveAccessibleDescription(/comissão/);
    const previous = await page.evaluate(() => JSON.stringify(localStorage));
    const popup = page.waitForEvent("popup");
    const request = page.waitForRequest((req) => req.url().endsWith(api));
    await button.press("Enter");
    expect((await request).postDataJSON()).toEqual({
      modelId: "quartz-g8",
      offerId: "quartz-g8-orbital-direct",
      scenario: "marketplace",
    });
    const tab = await popup;
    await expect(tab).toHaveURL("/produto/saida-simulada");
    await expect(
      tab.getByRole("heading", { name: "Saída simulada" }),
    ).toBeVisible();
    expect(
      await tab.evaluate(() => [document.referrer, window.opener]),
    ).toEqual(["", null]);
    await tab.close();
    await page.bringToFront();
    expect(await exits(page)).toBe(1);
    await expect(button).toBeFocused();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(
      previous,
    );
  },
);

for (const [scenario, reason] of [
  ["vendedor", "O vendedor mudou"],
  ["preco", "O preço aumentou"],
  ["afiliacao", "O vínculo de afiliado mudou"],
  ["variante", "A variante mudou"],
  ["destino", "O destino mudou"],
  ["estoque", "Oferta indisponível"],
] as const) {
  test(
    "bloqueia saída por mudança de " + scenario,
    { tag: scenario === "vendedor" ? "@smoke" : [] },
    async ({ page, context }) => {
      await page.setViewportSize({ width: 320, height: 360 });
      await page.goto(quartz + "?cenario=troca-" + scenario);
      await buy(page).click();
      const warning = page.getByRole("main").getByRole("alert");
      await expect(warning).toContainText(reason);
      await expect(warning).toBeFocused();
      await expect(warning).toBeInViewport();
      expect(context.pages()).toHaveLength(1);
      expect(await exits(page)).toBe(0);
      if (scenario !== "vendedor") return;
      await page.getByRole("link", { name: "Rever ofertas" }).press("Enter");
      await expect(page).toHaveURL(/atual-vendedor/);
      await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
        "Vendido por Orbital Hardware",
      );
      expect(context.pages()).toHaveLength(1);
      const popup = page.waitForEvent("popup");
      await buy(page).click();
      await (await popup).close();
      expect(await exits(page)).toBe(1);
    },
  );
}

for (const failure of ["rede", "bloqueio"]) {
  test(
    "nova conferência sem abertura após " + failure,
    async ({ page, context }) => {
      if (failure === "rede")
        await page.route("**" + api, (route) => route.abort(), { times: 1 });
      else
        await page.addInitScript(() => {
          window.open = () => null;
        });
      await page.goto(quartz);
      await buy(page).click();
      await expect(page.getByRole("main")).toContainText(
        failure === "rede"
          ? "Não foi possível conferir"
          : "bloqueou a nova aba",
      );
      await page
        .getByRole("button", { name: /Conferir novamente/ })
        .first()
        .focus();
      await page.keyboard.down("Enter");
      await expect(page.getByRole("main")).toContainText("Oferta conferida");
      await page.keyboard.down("Enter");
      await page.keyboard.up("Enter");
      await expect(page.getByRole("main")).toContainText("Oferta conferida", {
        timeout: 1000,
      });
      expect(context.pages()).toHaveLength(1);
      expect(await exits(page)).toBe(0);
      if (failure === "rede") {
        // A resposta da reconferência chegou entre os dois cliques.
        await buy(page).dispatchEvent("click", { detail: 2 });
        await expect(page.getByRole("main")).toContainText("Oferta conferida", {
          timeout: 1000,
        });
        const popup = page.waitForEvent("popup");
        await buy(page).click();
        await (await popup).close();
        expect(await exits(page)).toBe(1);
      }
    },
  );
}
for (const action of ["cancelar", "trocar variante"]) {
  test("descarta resposta após " + action, async ({ page, context }) => {
    let requests = 0;
    const gate = Promise.withResolvers<void>();
    await page.route("**" + api, async (route) => {
      requests++;
      const response = await route.fetch();
      await gate.promise;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await page.goto("/produto/gpu-4060");
    try {
      const sent = page.waitForRequest((req) => req.url().endsWith(api));
      await buy(page).dblclick();
      await sent;
      const cancel = page.getByRole("button", { name: "Cancelar conferência" });
      await expect(cancel).toBeVisible();
      if (action === "cancelar") {
        await cancel.press("Enter");
        await expect(buy(page)).toBeFocused();
      } else {
        await page
          .getByRole("link", { name: "GeForce RTX 4060 Ti" })
          .press("Enter");
        await expect(page).toHaveTitle(/4060 Ti/);
      }
    } finally {
      gate.resolve();
      await page.unrouteAll({ behavior: "wait" });
    }
    expect(requests).toBe(1);
    await expect(buy(page)).toBeEnabled();
    expect(context.pages()).toHaveLength(1);
    expect(await exits(page)).toBe(0);
  });
}
for (const width of [320, 1280]) {
  test(
    "rever ofertas mantém o título abaixo do cabeçalho em " + width + " px",
    async ({ page }) => {
      await page.setViewportSize({ width, height: 360 });
      await page.goto(quartz + "?cenario=troca-vendedor");
      await buy(page).click();
      await page.getByRole("link", { name: "Rever ofertas" }).click();
      await expect(page).toHaveURL(/atual-vendedor#ofertas/);
      const title = page.getByRole("heading", { name: "Ofertas", exact: true });
      await expect(title).toBeInViewport();
      await expect(buy(page)).toBeEnabled();
      await expect(title).toBeFocused();
      const bottom = await page
        .getByRole("banner")
        .evaluate((el) => el.getBoundingClientRect().bottom);
      await expect
        .poll(() => title.evaluate((el) => el.getBoundingClientRect().top))
        .toBeGreaterThanOrEqual(bottom);
    },
  );
}
