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
    .getByRole("button", { name: "Voltar à busca" })
    .click();
  await expect(compare).toBeFocused();
});
