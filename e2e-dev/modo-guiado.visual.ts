import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { referenceTime } from "../src/mocks/catalog-clock";
import { compare } from "./guided-comparison";

const results = {
  initial: "Sua configuração começa aqui",
  filled: "Sua configuração começa aqui",
  recommended: "Configuração recomendada",
  offers: "Ofertas das peças",
  insufficient: "Orçamento insuficiente",
  unavailable: "Configuração indisponível",
  changed: "As condições mudaram",
  failure: "Não conseguimos consultar as configurações",
} as const;
type State = keyof typeof results;

async function showState(page: Page, state: State) {
  if (state === "offers" || state === "changed") {
    const { exit } = await compare(
      page,
      state === "changed" ? "price-increases-on-exit" : "comparacao-ofertas",
    );
    if (state === "changed") await exit.click();
  } else if (state === "initial") {
    await page.goto("/modo-guiado");
    await expect(page.getByRole("textbox")).toHaveValue("");
  } else {
    const scenario =
      state === "failure"
        ? "failure"
        : state === "unavailable"
          ? "expired"
          : "available";
    const budget = state === "insufficient" ? "4419.99" : "4500";
    await page.goto(
      `/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=${budget}&guiadoCenario=${scenario}`,
    );
    if (state === "filled")
      await expect(page.getByRole("textbox")).toHaveValue("4.500,00");
    else await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  }
  await expect(
    page.getByRole("heading", { name: results[state], exact: true }),
  ).toBeVisible();
}

for (const theme of ["dark", "light"]) {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1440, height: 900 },
  ]) {
    for (const state of Object.keys(results) as State[]) {
      const name = `guided-${theme}-${viewport.width}-${state}`;
      test(name, async ({ page, baseURL }) => {
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        if (!baseURL) throw new Error("Missing development URL");
        await page.setViewportSize(viewport);
        await page
          .context()
          .addCookies([{ name: "kurotech-theme", value: theme, url: baseURL }]);
        await page.clock.setFixedTime(new Date(referenceTime));
        await showState(page, state);
        await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
        await page.evaluate(async () => {
          window.scrollTo({ top: 0, behavior: "instant" });
          await document.fonts.ready;
          await Promise.all(
            Array.from(document.images, (image) => image.decode()),
          );
        });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(viewport.width);
        // Exclui a interface de desenvolvimento da imagem, mantendo a verificação dos erros.
        await page.addStyleTag({
          content: "nextjs-portal { display:none !important }",
        });
        await expect(page).toHaveScreenshot(name + ".png", {
          fullPage: true,
          animations: "disabled",
        });
        const report = await new AxeBuilder({ page })
          .exclude("nextjs-portal")
          .analyze();
        expect(
          report.violations.map(({ id, nodes }) => [
            id,
            nodes.map((node) => node.target),
          ]),
        ).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  }
}
