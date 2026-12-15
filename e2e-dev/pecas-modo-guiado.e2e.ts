import { expect, test } from "@playwright/test";

test("explica a torre no teto exato sem cobrar duas vezes pelas peças incluídas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 240 });
  await page.goto("/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4420");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  const result = page.getByRole("region", { name: "Configuração recomendada" });
  await expect(
    result.getByRole("heading", { name: "Configuração recomendada" }),
  ).toBeInViewport({ ratio: 1 });
  const items = result
    .getByRole("list", { name: "Peças da torre" })
    .getByRole("listitem");
  await expect(items).toHaveCount(6);
  await expect(items).toContainText([
    /Processador A · 4 núcleos/,
    /Placa-mãe B/,
    /Módulo DDR4 · 8 GB/,
    /SSD NVMe · 1 TB/,
    /Fonte E/,
    /Gabinete F/,
  ]);
  await expect(items.first()).toContainText("Vídeo integrado");
  await expect(items.first()).toContainText("Cooler incluído");
  const memory = items.filter({ hasText: "Módulo DDR4" });
  await expect(memory).toContainText("2 unidades");
  await expect(memory).toContainText(/R\$\s*560,00/);
  await expect(
    result.getByText("Total das peças no PIX", { exact: true }),
  ).toBeVisible();
  await expect(result.getByRole("definition")).toHaveText(/R\$\s*4\.420,00/);
  await expect(result.getByText("Total igual ao seu teto")).toBeVisible();
  await expect(result).toContainText(
    /frete, montagem, sistema operacional ou periféricos/,
  );
  await expect(result.getByRole("link")).toHaveCount(0);
});

test("mantém os subtotais de uma placa dedicada e a diferença do teto confirmado", async ({
  page,
}) => {
  await page.goto(
    "/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=5000.01",
  );
  const budget = page.getByRole("textbox", {
    name: "Teto do orçamento em reais",
  });
  await budget.press("Enter");
  const result = page.getByRole("region", { name: "Configuração recomendada" });
  const items = result
    .getByRole("list", { name: "Peças da torre" })
    .getByRole("listitem");
  await expect(items).toHaveCount(7);
  await expect(items).toContainText([
    /Processador B · 6 núcleos/,
    /Placa de vídeo B · 6 GB/,
    /Placa-mãe B/,
  ]);
  await expect(items.first()).not.toContainText("Vídeo integrado");
  await expect(items.filter({ hasText: "Placa de vídeo B" })).toContainText(
    /R\$\s*720,00/,
  );
  await expect(result).toContainText(/R\$\s*4\.620,00/);
  await expect(result).toContainText(/R\$\s*380,01 abaixo do seu teto/);
  await budget.fill("4800");
  await expect(result).toContainText(/R\$\s*380,01 abaixo do seu teto/);
});

for (const theme of ["dark", "light"]) {
  test(`mostra modelos, kits e preços extensos sem cortes no tema ${theme}`, async ({
    page,
    baseURL,
  }) => {
    if (!baseURL) throw new Error("URL da demonstração ausente");
    await page
      .context()
      .addCookies([{ name: "kurotech-theme", value: theme, url: baseURL }]);
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(
      "/modo-guiado?guiadoCenario=composicao-detalhada&jogo=cs2&prioridade=fluidez&orcamento=12345683748.15",
    );
    await expect(page.locator("html")).toHaveCSS("color-scheme", theme);
    await page.getByRole("button", { name: "Encontrar meu PC" }).click();
    const result = page.getByRole("region", {
      name: "Configuração recomendada",
    });
    const items = result
      .getByRole("list", { name: "Peças da torre" })
      .getByRole("listitem");
    await expect(items).toHaveCount(9);
    await expect(items.first()).toContainText(
      /Processador Série Edição Especial.*Bancadas Compactas/,
    );
    await expect(items.first()).toContainText(/R\$\s*12\.345\.678\.900,12/);
    await expect(items.filter({ hasText: "2 unidades" })).toHaveCount(1);
    await expect(items.filter({ hasText: /kit de 2 módulos/i })).toHaveCount(1);
    await expect(result).toContainText(/R\$\s*12\.345\.683\.748,14/);
    await expect(result).toContainText(/R\$\s*0,01 abaixo do seu teto/);
    for (const width of [320, 1024, 1440]) {
      await page.setViewportSize({ width, height: 720 });
      expect(
        await result.evaluate((panel) =>
          [panel, ...panel.querySelectorAll("*")]
            .filter(
              (el) => el.clientWidth > 1 && el.scrollWidth > el.clientWidth + 1,
            )
            .map((el) => el.textContent),
        ),
      ).toEqual([]);
    }
  });
}
