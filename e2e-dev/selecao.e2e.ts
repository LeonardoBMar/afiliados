import { expect, test } from "@playwright/test";
const demo = "/design-system/minha-build";
test("a origem pública não autoriza trocar e a categoria livre pode ser removida", async ({
  page,
}) => {
  await page.goto("/busca?categoria=placa-de-video&origem=bancada");
  await expect(page).toHaveURL(/busca\?categoria=placa-de-video$/);
  await expect(
    page.getByRole("button", { name: /Selecionar|Substituir/ }),
  ).toHaveCount(0);
  await page.getByText("Limpar filtros", { exact: true }).click();
  await expect(page).toHaveURL(/busca$/);
});
test("fixa a categoria ao limpar filtros e cancelar mantém a montagem", async ({
  page,
}) => {
  await page.goto(demo);
  await page
    .getByRole("button", { name: "Adicionar Processador A", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Adicionado: Processador A" }),
  ).toBeVisible();
  const read = () =>
    page.evaluate(() => localStorage.getItem("kurotech:minha-build"));
  const before = await read();
  expect(before).toContain("cpu");
  await page.getByRole("button", { name: "Bancada · GPU" }).click();
  await expect(page).toHaveURL(
    /busca\?categoria=placa-de-video&origem=bancada$/,
  );
  await page.getByText("Em estoque", { exact: false }).first().click();
  await page.getByText("Limpar filtros", { exact: true }).click();
  await expect(page).toHaveURL(
    /busca\?categoria=placa-de-video&origem=bancada$/,
  );
  await page
    .getByRole("button", { name: /^Cancelar seleção · Voltar/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Bancada · GPU" }),
  ).toBeFocused();
  expect(await read()).toBe(before);
});

test("o Guiado usa a recomendação temporária e não importa a troca", async ({
  page,
}) => {
  await page.goto(demo);
  await page.getByRole("button", { name: "Guiado · Processador" }).click();
  await expect(page.getByText(/CPU AM5.*AM4/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancelar seleção · Voltar ao Guiado" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Mostrar somente compatíveis" })
    .click();
  await page.getByRole("button", { name: "Confirmar filtro" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Explorar alternativas" }).click();
  await page
    .getByRole("article")
    .filter({ hasText: "Ryzen 5 5600" })
    .getByRole("button", { name: "Trocar" })
    .click();
  await expect(page.getByText(/Diferença estimada/)).toContainText("371,00");
  await expect(page.getByText("Total pendente")).toBeVisible();
  await expect(page.getByText(/Subtotal conhecido/)).toContainText("4.049,00");
  await page.getByRole("button", { name: "Confirmar alteração" }).click();
  await expect(
    page.getByRole("heading", { name: /Bancada simulada/ }),
  ).toBeFocused();
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
  ).toBeNull();
});
test(
  "a Bancada adiciona sem conflito, retorna à posição e permite desfazer",
  { tag: "@smoke" },
  async ({ page }) => {
    await page.goto(demo);
    await page.getByRole("button", { name: "Bancada · GPU" }).click();
    await expect(page.getByText(/Orçamento não informado/)).toBeVisible();
    await page
      .getByRole("article")
      .filter({ hasText: "GeForce RTX 4060 Ti" })
      .getByRole("button", { name: "Selecionar" })
      .click();
    await expect(
      page.getByRole("button", { name: "Bancada · GPU" }),
    ).toBeFocused();
    expect(
      await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
    ).toContain("gpu-4060-ti");
    await page.getByRole("button", { name: "Desfazer" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
      )
      .not.toContain("gpu-4060-ti");
  },
);

test("confere o total com a placa dedicada e cancela a troca sem gravar", async ({
  page,
}) => {
  await page.goto(demo);
  await page.getByRole("button", { name: "Guiado · GPU" }).click();
  const first = page.getByRole("article").first();
  await expect(first).toContainText("Compatível");
  await first.getByRole("button", { name: "Trocar" }).click();
  const review = page.getByRole("dialog", { name: "Revisar seleção" });
  await expect(
    review.getByRole("heading", { name: "Revisar seleção" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  await expect(page.getByText(/Total estimado/)).toContainText("6.269,00");
  await expect(page.getByText(/Saldo em relação/)).toContainText("231,00");
  await page.keyboard.press("Escape");
  await expect(first.getByRole("button", { name: "Trocar" })).toBeFocused();
  await page
    .getByRole("button", { name: /^Cancelar seleção · Voltar/ })
    .click();
  await expect(
    page.getByRole("button", { name: "Guiado · GPU" }),
  ).toBeFocused();
  expect(
    await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
  ).toBeNull();
});

test("preserva quantidade e sinaliza preço desconhecido na troca da RAM", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto(demo);
  await page.getByRole("button", { name: "Guiado · RAM" }).click();
  const qty = page.getByLabel("Quantidade");
  await qty.fill("0");
  await expect(qty).toHaveAttribute("aria-invalid", "true");
  await qty.fill("2");
  await expect(page.getByLabel("Quantidade")).toHaveValue("2");
  await page
    .getByRole("article")
    .filter({ hasText: "Flux D32" })
    .getByRole("button", { name: "Trocar" })
    .click();
  await expect(page.getByText("Diferença pendente")).toBeVisible();
  await expect(page.getByText("Total pendente")).toBeVisible();
  await expect(page.getByRole("dialog")).toContainText("2 × Flux D32");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(page.getByLabel("Quantidade")).toHaveValue("2");
});

test("mantém a restrição confirmada ao filtrar e avisa quando a consulta pede outra posição", async ({
  page,
}) => {
  await page.goto(demo);
  await page.getByRole("button", { name: "Guiado · GPU" }).click();
  const only = page.getByRole("button", {
    name: "Mostrar somente compatíveis",
  });
  await only.click();
  await page.getByRole("button", { name: "Confirmar filtro" }).click();
  await page.getByText("Em estoque", { exact: false }).first().click();
  await expect(page).toHaveURL(/estoque=1/);
  await expect(only).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("article")).toHaveCount(1);
  const input = page.locator("#campo-busca");
  await input.fill("processador");
  await input.press("Enter");
  await expect(page.getByText(/A posição continua fixa/)).toBeVisible();
  await expect(only).toHaveAttribute("aria-pressed", "true");
});

test("preserva a intenção de adicionar outra memória ao filtrar", async ({
  page,
}) => {
  await page.goto(demo);
  await page.getByRole("button", { name: "Guiado · RAM" }).click();
  const target = page.getByRole("combobox", { name: "Posição" });
  await target.selectOption("");
  await page.getByLabel("Quantidade").fill("3");
  await page.getByText("Em estoque", { exact: false }).first().click();
  await expect(page).toHaveURL(/estoque=1/);
  await expect(target).toHaveValue("");
  await expect(page.getByLabel("Quantidade")).toHaveValue("3");
});

for (const scenario of [
  "cancelamento",
  "referência perdida",
  "revisão concorrente",
])
  test("adição enfileirada com " + scenario, async ({ page, context }) => {
    await page.goto(demo);
    await page.getByRole("button", { name: "Bancada · GPU" }).click();
    const select = page
      .getByRole("article")
      .filter({ hasText: "GeForce RTX 4060 Ti" })
      .getByRole("button", { name: "Selecionar" });
    await expect(select).toBeVisible();
    const other = await context.newPage();
    await other.goto(demo);
    await other.evaluate(
      () =>
        new Promise<void>((resolve) => {
          void navigator.locks.request(
            "kurotech:minha-build",
            () => new Promise<void>(() => resolve()),
          );
        }),
    );
    await select.click();
    await expect(page.getByText("Salvando seleção…")).toBeVisible();
    if (scenario === "referência perdida") {
      await page.evaluate(() =>
        sessionStorage.removeItem("kurotech.search.selection.v1"),
      );
      await other.close();
      await expect(page).toHaveURL(/busca\?categoria=placa-de-video$/);
      expect(
        await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
      ).toBeNull();
      return;
    }
    if (scenario === "revisão concorrente") {
      // A revisão já está no disco, mas a notificação de storage ainda não chegou.
      await page.evaluate(() =>
        localStorage.setItem(
          "kurotech:minha-build",
          JSON.stringify({
            formatVersion: 1,
            editRevision: 1,
            updatedAt: "2026-12-01T00:00:00Z",
            items: [
              {
                kind: "component",
                mode: "buy",
                modelId: "cpu-5600",
                quantity: 1,
              },
            ],
          }),
        ),
      );
      await other.close();
      await expect(
        page.getByText("A montagem mudou. Confira antes de repetir."),
      ).toBeVisible();
      await expect(select).toBeVisible();
      return;
    }
    await page.getByRole("button", { name: /^Cancelar seleção/ }).click();
    await page.getByRole("button", { name: "Guiado · RAM" }).click();
    await expect(page.getByLabel("Quantidade")).toBeVisible();
    await other.close();
    await page.evaluate(() =>
      navigator.locks.request("kurotech:minha-build", () => {}),
    );
    expect(
      await page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
    ).toBeNull();
    await expect(page.getByLabel("Quantidade")).toBeVisible();
  });

for (const clear of [false, true])
  test(
    "ao recarregar preços após gravar a troca não oferece cancelamento " +
      (clear ? "com limpeza externa" : "sem limpeza"),
    async ({ page, context }) => {
      await page.goto(demo);
      await page
        .getByRole("button", { name: "Adicionar Processador A", exact: true })
        .click();
      await expect(
        page.getByRole("button", { name: "Adicionado: Processador A" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Bancada · Processador" }).click();
      await page
        .getByRole("article")
        .filter({ hasText: "Ryzen 5 5600" })
        .getByRole("button", { name: "Substituir" })
        .click();
      const confirm = page.getByRole("button", { name: "Confirmar alteração" });
      await expect(confirm).toBeVisible();
      const hold = Promise.withResolvers<void>();
      await page.route("**/busca?*", async (route) => {
        if (route.request().method() === "POST") await hold.promise;
        await route.continue();
      });
      try {
        await confirm.click();
        await expect
          .poll(() =>
            page.evaluate(() => localStorage.getItem("kurotech:minha-build")),
          )
          .toContain("cpu-5600");
        await expect(
          page.getByRole("button", { name: /^Cancelar seleção/ }),
        ).toBeDisabled();
        if (clear) {
          const other = await context.newPage();
          await other.goto(demo);
          await other.evaluate(() =>
            localStorage.removeItem("kurotech:minha-build"),
          );
          await other.close();
        }
      } finally {
        hold.resolve();
      }
      await expect(
        page.getByRole("button", { name: "Bancada · Processador" }),
      ).toBeFocused();
    },
  );
