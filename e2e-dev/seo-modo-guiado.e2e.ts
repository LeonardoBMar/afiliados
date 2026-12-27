import { expect, test } from "@playwright/test";
import sharp from "sharp";
const title = "Monte seu PC por Perfil de Uso e Orçamento | KuroTech BR";
const description =
  "Escolha como vai usar o PC e informe seu orçamento para descobrir uma configuração, entender cada componente e comparar ofertas nas lojas.";
const paths = [
  "/modo-guiado",
  "/modo-guiado?jogo=valorant&prioridade=qualidade&orcamento=4500.50",
  "/modo-guiado?jogo=cs2&jogo=x&orcamento=invalido",
];
test.describe("HTML do Guiado sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const profile of ["cotidiano", "multitarefa"]) {
    test(`preserva somente os campos de estudo no HTML sem hidratação · ${profile}`, async ({
      page,
    }) => {
      const response = await page.goto(
        `/modo-guiado?uso=estudo&perfil=${profile}&orcamento=4620.01`,
      );
      const html = await response?.text();
      expect(html).toContain("Uso cotidiano");
      expect(html).not.toMatch(
        /CS2|Valorant|1080p|FPS|Melhor imagem|name="(?:jogo|prioridade)"/,
      );
      await expect(
        page.locator(`form input[name="uso"][value="${profile}"]`),
      ).toBeChecked();
      await expect(page.locator('form input[name="orcamento"]')).toHaveValue(
        "4.620,01",
      );
    });
  }
  test(
    "exibe as perguntas no HTML inicial e permite consultar o método",
    { tag: "@smoke" },
    async ({ page }) => {
      const response = await page.goto("/modo-guiado");
      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toHaveText(
        "Encontre o PC para o seu uso",
      );
      const html = await response?.text();
      expect(html).not.toMatch(
        /CS2|Valorant|1080p|FPS|Melhor imagem|name="(?:jogo|prioridade)"/,
      );
      expect(html).toContain("<form");
      expect(html).toContain("<legend");
      await expect(main.getByText("Carregando preferências…")).toBeHidden();
      expect(html).toContain("Teto do orçamento em reais");
      expect(await main.locator("noscript").textContent()).toContain(
        "Ative o JavaScript",
      );
      for (const text of ["Jogar", "Estudar e trabalhar", "PIX", "frete"])
        await expect(main).toContainText(text);
      await expect(
        main.locator('a[href="/como-funciona"]').first(),
      ).toBeVisible();
      await expect(
        main.getByRole("heading", { name: "Configuração recomendada" }),
      ).toHaveCount(0);
    },
  );
  test.describe("prévia social", () => {
    test.use({ userAgent: "Twitterbot/1.0" });
    test("mantém identidade, canônica e prévia estáveis sem escolhas individuais", async ({
      page,
      request,
    }) => {
      await page.goto("/");
      const home = new URL(
        (await page
          .locator('head link[rel="canonical"]')
          .getAttribute("href")) ?? "",
      );
      const canonical = new URL("/modo-guiado", home).href;
      const image = new URL("/modo-guiado/compartilhamento", home);
      for (const path of paths) {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        expect(response?.headers()["x-robots-tag"]).toBeUndefined();
        const head = page.locator("head");
        expect(await head.locator("title").textContent()).toBe(title);
        await expect(head.locator('link[rel="canonical"]')).toHaveAttribute(
          "href",
          canonical,
        );
        for (const [name, value] of Object.entries({
          robots: "noindex, nofollow",
          description,
          "og:title": title,
          "og:description": description,
          "og:url": canonical,
          "og:image": image.href,
          "og:image:width": "1200",
          "og:image:height": "630",
          "twitter:card": "summary_large_image",
          "twitter:image": image.href,
        })) {
          await expect(
            head.locator(
              `meta[${name.startsWith("og:") ? "property" : "name"}="${name}"]`,
            ),
          ).toHaveAttribute("content", value);
        }
        await expect(
          head.locator('meta[property="og:image:alt"]'),
        ).toHaveAttribute("content", /Monte seu PC com o KuroTech BR/);
        const graph = await page
          .locator('script[type="application/ld+json"]')
          .textContent();
        expect(JSON.parse(graph ?? "")).toEqual({
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: canonical,
          inLanguage: "pt-BR",
          isPartOf: { "@id": new URL("#site", home).href },
          publisher: { "@id": new URL("#organizacao", home).href },
        });
      }
      const preview = await request.get(image.pathname);
      expect(preview.headers()["content-type"]).toBe("image/jpeg");
      expect(await sharp(await preview.body()).metadata()).toMatchObject({
        width: 1200,
        height: 630,
      });
      expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
        "/modo-guiado",
      );
    });
  });
});

test("mantém título e hierarquia ao consultar a torre e abrir as ofertas", async ({
  page,
}) => {
  await page.goto("/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500");
  await page.getByRole("button", { name: "Encontrar meu PC" }).click();
  const main = page.getByRole("main");
  await expect(
    main.getByRole("heading", { level: 2, name: "Configuração recomendada" }),
  ).toBeVisible();
  for (const name of [
    "Por que esta torre?",
    "Desempenho em jogo",
    "Peças da torre",
  ])
    await expect(main.getByRole("heading", { level: 3, name })).toBeVisible();
  await main.getByRole("button", { name: "Ver ofertas das peças" }).click();
  await expect(
    main.getByRole("heading", { level: 2, name: "Ofertas das peças" }),
  ).toBeVisible();
  await expect(
    main.getByRole("heading", { level: 3, name: /Processador A/ }),
  ).toBeVisible();
  await expect(page).toHaveTitle(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/modo-guiado$/,
  );
});

test("o HTML indica espera quando o navegador aceita JavaScript e ainda não executou os scripts", async ({
  page,
}) => {
  // Isolar o primeiro HTML, inclusive dos scripts inline que revelam o Suspense.
  await page.route(
    "**/modo-guiado",
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy": "script-src 'none'",
        },
      });
    },
    { times: 1 },
  );
  await page.goto("/modo-guiado");
  await expect(
    page.getByRole("status").filter({ hasText: "Carregando preferências…" }),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("link")).toHaveCount(0);
  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Teto do orçamento em reais" }),
  ).toBeVisible();
  await expect(page.getByText("Carregando preferências…")).toBeHidden();
});
