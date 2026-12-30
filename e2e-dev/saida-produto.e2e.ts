import { expect } from "@playwright/test";
import { test } from "./local-commerce";
import type { Locator, Page } from "@playwright/test";

const api = "/api/produto/reconferencia";
const quartz = "/produto/quartz-g8";
const hub = "/produto/arc-hub";
async function expectEmptyBuild(page: Page) {
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
  ).toBeNull();
}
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
async function completePurchase(
  page: Page,
  button: Locator,
  expected: { modelId: string; offerId: string; scenario?: string },
) {
  await expect(button).toBeEnabled();
  const previous = await page.evaluate(() => JSON.stringify(localStorage));
  const popup = page.waitForEvent("popup");
  const request = page.waitForRequest((req) => req.url().endsWith(api));
  await button.press("Enter");
  expect((await request).postDataJSON()).toEqual(expected);
  const tab = await popup;
  await expect(tab).toHaveURL("/produto/saida-simulada");
  await expect(
    tab.getByRole("heading", { name: "Saída simulada" }),
  ).toBeVisible();
  expect(await tab.evaluate(() => [document.referrer, window.opener])).toEqual([
    "",
    null,
  ]);
  await tab.close();
  await page.bringToFront();
  expect(await exits(page)).toBe(1);
  await expect(button).toBeFocused();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(
    previous,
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
    await completePurchase(page, button, {
      modelId: "quartz-g8",
      offerId: "quartz-g8-orbital-direct",
      scenario: "marketplace",
    });
  },
);

test("compra avulsa preserva a variante e a loja da Busca sem iniciar uma montagem", async ({
  page,
}) => {
  await page.goto("/busca?categoria=keyboard&loja=orbital");
  await expectEmptyBuild(page);
  await page
    .getByRole("article")
    .filter({ hasText: "Axis K75 TKL Wireless" })
    .getByRole("link")
    .press("Enter");
  const offer = page
    .getByRole("region", { name: "Ofertas" })
    .getByRole("group")
    .first();
  await expect(offer).toContainText("Parceiro Orbital");
  await expect(offer).toContainText("629,90");
  await expect(
    page.getByRole("button", { name: "Adicionar à Minha Build" }),
  ).toBeVisible();
  await completePurchase(page, buy(page), {
    modelId: "axis-k75-tkl",
    offerId: "axis-k75-tkl-orbital-partner",
  });
  await expectEmptyBuild(page);
});

test("compra de acessório exige nova decisão pelo preço atualizado sem criar um PC", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(hub + "?cenario=troca-preco");
  await expectEmptyBuild(page);
  const offers = page.getByRole("region", { name: "Ofertas" });
  await expect(offers).toContainText("89,00");
  await buy(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "O preço aumentou",
  );
  await expectEmptyBuild(page);
  await page.getByRole("link", { name: "Rever ofertas" }).click();
  await expect(offers).toContainText("99,00");
  expect(context.pages()).toHaveLength(1);
  expect(await exits(page)).toBe(0);
  await completePurchase(page, buy(page), {
    modelId: "arc-hub",
    offerId: "arc-hub-orbital",
    scenario: "atual-preco",
  });
  await expectEmptyBuild(page);
});

test("acessório sem oferta vigente mantém a ficha sem autorizar saída", async ({
  page,
}) => {
  await page.goto(hub + "?cenario=vencida");
  await expect(page.getByRole("region", { name: "Ofertas" })).toContainText(
    "Sem oferta disponível",
  );
  await expect(buy(page)).toHaveCount(0);
  await expectEmptyBuild(page);
});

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
for (const action of [
  "cancelar",
  "trocar variante",
  "cancelar compra avulsa",
]) {
  test("descarta resposta após " + action, async ({ page, context }) => {
    let requests = 0;
    const gate = Promise.withResolvers<void>();
    await page.route("**" + api, async (route) => {
      requests++;
      const response = await route.fetch();
      await gate.promise;
      await route.fulfill({ response }).catch(() => undefined);
    });
    await page.goto(
      action === "cancelar compra avulsa" ? hub : "/produto/gpu-4060",
    );
    await expectEmptyBuild(page);
    try {
      const sent = page.waitForRequest((req) => req.url().endsWith(api));
      await buy(page).dblclick();
      await sent;
      const cancel = page.getByRole("button", { name: "Cancelar conferência" });
      await expect(cancel).toBeVisible();
      if (action !== "trocar variante") {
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
    await expectEmptyBuild(page);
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
