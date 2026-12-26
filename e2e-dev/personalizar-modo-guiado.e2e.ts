import { expect, test, type Page } from "@playwright/test";
import { compare } from "./guided-comparison";

async function recommend(page: Page, study = false) {
  await page.goto("/modo-guiado");
  for (const name of study
    ? ["Estudar e trabalhar", "Multitarefa"]
    : ["Jogar", "CS2", "Mais FPS"]) {
    await page.getByRole("radio", { name }).press("Space");
  }
  await page
    .getByRole("textbox", { name: "Teto do orçamento em reais" })
    .fill(study ? "4620" : "4420");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  await expect(
    page.getByRole("region", { name: "Configuração recomendada" }),
  ).toBeVisible();
  return page.getByRole("button", { name: "Personalizar meu PC" });
}
function saved(page: Page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("kurotech:minha-build") ?? "null"),
  );
}

for (const study of [false, true]) {
  test(
    `E2E-06 @guided-${study ? "study" : "gaming"} importa perfil, escolhas e origem`,
    { tag: "@smoke" },
    async ({ page }) => {
      const action = await recommend(page, study);
      expect(await saved(page)).toBeNull();
      await action.press("Enter");
      if (study) {
        const dialog = page.getByRole("dialog", {
          name: "Personalizar meu PC",
        });
        await expect(dialog).toContainText("AM5");
        await expect(dialog).toContainText("AM4");
        expect(await saved(page)).toBeNull();
        await dialog
          .getByRole("button", { name: "Confirmar importação" })
          .press("Enter");
      }
      await expect(page).toHaveURL(/\/bancada$/);
      const build = await saved(page);
      expect(build).toMatchObject({
        editRevision: 1,
        origin: { id: study ? "torre-b" : "torre-a", revision: 1 },
        budgetCents: study ? 462000 : 442000,
        items: expect.arrayContaining([
          expect.objectContaining({
            modelId: "memory",
            quantity: 2,
            offerId: "oferta-memory",
          }),
        ]),
      });
      expect(build.profile).toEqual(
        study
          ? { purpose: "study-work", workload: "multitarefa" }
          : { game: "cs2", resolution: "1080p", priority: "fluidez" },
      );
      await page.goBack();
      expect(await saved(page)).toEqual(build);
    },
  );
}
test.describe("Toque", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });
  test(
    "E2E-08 @guided-replace cancela, confirma e desfaz a importação",
    { tag: "@smoke" },
    async ({ page }) => {
      const action = await recommend(page);
      const initial = {
        formatVersion: 1,
        editRevision: 4,
        updatedAt: "2026-12-01T00:00:00Z",
        budgetCents: 300000,
        items: [
          { kind: "component", modelId: "video-b", quantity: 1, mode: "reuse" },
          {
            kind: "peripheral",
            modelId: "vector-m2",
            quantity: 1,
            mode: "buy",
          },
        ],
      };
      await page.evaluate(
        (data) =>
          localStorage.setItem("kurotech:minha-build", JSON.stringify(data)),
        initial,
      );
      await page.reload();
      await action.scrollIntoViewIfNeeded();
      const scroll = await page.evaluate(() => scrollY);
      await action.tap();
      const dialog = page.getByRole("dialog", {
        name: "Personalizar meu PC",
      });
      await expect(dialog).toContainText("Já possuo");
      await expect(dialog).toContainText("teto do PC");
      await expect(dialog).toContainText(/Periféricos.*249,90/);
      await expect(dialog).toContainText("Mais FPS");
      await dialog.getByRole("button", { name: "Cancelar" }).click();
      await expect(action).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      expect(await saved(page)).toEqual(initial);
      await action.tap();
      await dialog
        .getByRole("button", { name: "Substituir configuração" })
        .click();
      await expect(page).toHaveURL(/\/bancada$/);
      expect((await saved(page)).items).toContainEqual(initial.items[1]);
      await page.getByRole("button", { name: "Desfazer", exact: true }).click();
      await expect
        .poll(() => saved(page))
        .toMatchObject({
          editRevision: 6,
          budgetCents: 300000,
          items: initial.items,
        });
    },
  );
});

test("Preço alterado exige nova prévia se outra aba editar a montagem", async ({
  page,
  context,
}) => {
  await compare(page, "price-increases-on-exit");
  const action = page.getByRole("button", { name: "Personalizar meu PC" });
  await action.click();
  const dialog = page.getByRole("dialog", { name: "Personalizar meu PC" });
  await expect(dialog).toContainText(/4\.420,00.*4\.430,00/);
  const other = await context.newPage();
  await other.goto("/bancada");
  const data = {
    formatVersion: 1,
    editRevision: 1,
    updatedAt: "2026-12-01T00:00:00Z",
    items: [
      { kind: "component", modelId: "video-b", mode: "reuse", quantity: 1 },
    ],
  };
  await other.evaluate(
    (build) =>
      localStorage.setItem("kurotech:minha-build", JSON.stringify(build)),
    data,
  );
  await dialog.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.getByText(/Revise e tente novamente/)).toBeVisible();
  expect(await saved(page)).toEqual(data);
  await action.click();
  await expect(dialog).toContainText("Já possuo");
  await page.keyboard.press("Escape");
  await expect(action).toBeFocused();
});
test("Falha de escrita mantém a recomendação aberta sem indicar sucesso", async ({
  page,
}) => {
  const action = await recommend(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "kurotech:minha-build")
        throw new DOMException("Quota", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await action.click();
  await expect(page.getByText(/gravação falhou/)).toBeVisible();
  await expect(page).toHaveURL(/modo-guiado/);
  expect(await saved(page)).toBeNull();
});

test("Sair do Guiado enquanto a gravação aguarda a trava abandona a importação", async ({
  page,
}) => {
  const action = await recommend(page);
  await page.evaluate(
    () =>
      new Promise<void>((ready) => {
        void navigator.locks.request(
          "kurotech:minha-build",
          () =>
            new Promise<void>((resolve) => {
              window.addEventListener("release-import", () => resolve(), {
                once: true,
              });
              ready();
            }),
        );
      }),
  );
  await action.click();
  await expect
    .poll(() =>
      page.evaluate(async () =>
        (await navigator.locks.query()).pending?.some(
          (lock) => lock.name === "kurotech:minha-build",
        ),
      ),
    )
    .toBe(true);
  await page
    .getByRole("link", { name: "Modo Bancada", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/bancada$/);
  await page.evaluate(() => window.dispatchEvent(new Event("release-import")));
  await page.evaluate(() =>
    navigator.locks.request("kurotech:minha-build", () => undefined),
  );
  expect(await saved(page)).toBeNull();
});
