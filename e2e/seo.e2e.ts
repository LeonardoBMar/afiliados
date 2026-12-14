import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("a Home pública publica a identidade e a hierarquia no HTML do servidor", async ({
  page,
  request,
}) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const publicHome = sitemap.match(/<loc>(https?:\/\/[^/]+\/)<\/loc>/)?.[1];
  expect(publicHome).toBeDefined();

  const head = page.locator("head");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
  expect(await head.locator("title").textContent()).toBe(
    "Monte seu PC Gamer e Compare Preços | KuroTech BR",
  );
  await expect(head.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    "Escolha as peças do seu primeiro PC gamer, encontre configurações para CS2 e Valorant em 1080p e compare preços em lojas brasileiras.",
  );
  const canonical = head.locator('link[rel="canonical"]');
  await expect(canonical).toHaveCount(1);
  expect(new URL((await canonical.getAttribute("href")) ?? "").href).toBe(
    publicHome,
  );

  const main = page.getByRole("main");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Escolha as peças do seu primeiro PC gamer",
  );
  await expect(
    main.getByText(
      "Informe o jogo e seu orçamento para encontrar uma configuração de torre para jogar em 1080p",
      { exact: true },
    ),
  ).toBeVisible();

  for (const name of [
    "Como você quer montar seu PC?",
    "Qual jogo você quer rodar?",
    "Configurações para CS2 em 1080p",
    "Radar de Ofertas",
  ]) {
    await expect(page.locator("h2").filter({ hasText: name })).toHaveCount(1);
  }

  const modes = main.getByRole("region", {
    name: "Como você quer montar seu PC?",
  });
  await expect(modes.getByRole("heading", { level: 3 })).toHaveText([
    "Modo Guiado",
    "Modo Bancada",
  ]);
});

test("indexa apenas páginas públicas e exclui os filtros e cenários da Home", async ({
  page,
  request,
}) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const urls = Array.from(
    (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    ([, url]) => new URL(url ?? ""),
  );
  expect(urls.map((url) => url.pathname).sort()).toEqual([
    "/",
    "/como-funciona",
    "/sobre",
    "/transparencia",
  ]);
  const origin = urls[0]?.origin ?? "";
  for (const url of urls) {
    expect(url.href).toBe(new URL(url.pathname, origin).href);
  }

  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBe(true);
  expect(await robots.text()).toContain(
    `Sitemap: ${new URL("/sitemap.xml", origin).href}`,
  );

  for (const path of [
    "/",
    "/?utm_source=campanha&gclid=exemplo&fbclid=exemplo",
  ]) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    expect(response?.headers()["x-robots-tag"]).toBeUndefined();
    const head = page.locator("head");
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    const canonical = await head
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    expect(new URL(canonical ?? "").href).toBe(new URL("/", origin).href);
  }

  for (const path of [
    "/?jogo=valorant&utm_source=campanha",
    "/?prioridade=qualidade",
    "/?orcamento=3000",
    "/?vitrineCenario=full-showcase",
  ]) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    const head = page.locator("head");
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, follow");
    const canonical = head.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    expect(new URL((await canonical.getAttribute("href")) ?? "").href).toBe(
      new URL("/", origin).href,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    expect(await response?.text()).not.toContain("Dados de demonstração");
  }
});

test.describe("raspador de compartilhamento", () => {
  test.use({ userAgent: "Twitterbot/1.0" });

  test("entrega dados estruturados da marca e a prévia social com ícones servidos", async ({
    page,
    request,
  }) => {
    const response = await page.goto("/");
    expect(response?.ok()).toBe(true);

    const head = page.locator("head");
    const canonical = await head
      .locator('link[rel="canonical"]')
      .getAttribute("href");
    const home = new URL(canonical ?? "");
    const title = await head.locator("title").textContent();
    const description = await head
      .locator('meta[name="description"]')
      .getAttribute("content");
    const organization = new URL("#organizacao", home).href;

    await expect(
      page.locator('script[type="application/ld+json"]'),
    ).toHaveCount(1);
    const jsonLd = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    expect(JSON.parse(jsonLd ?? "")).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          name: "KuroTech BR",
          url: home.href,
          inLanguage: "pt-BR",
          publisher: { "@id": organization },
        },
        {
          "@type": "Organization",
          "@id": organization,
          name: "KuroTech BR",
          url: home.href,
        },
      ],
    });

    for (const [property, content] of Object.entries({
      "og:type": "website",
      "og:site_name": "KuroTech BR",
      "og:locale": "pt_BR",
      "og:title": title,
      "og:description": description,
      "og:image:width": "1200",
      "og:image:height": "630",
      "og:image:type": "image/jpeg",
    })) {
      await expect(
        head.locator(`meta[property="${property}"]`),
      ).toHaveAttribute("content", content ?? "");
    }

    await expect(head.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      /KuroTech BR.*torre/i,
    );
    const sharingHome = await head
      .locator('meta[property="og:url"]')
      .getAttribute("content");
    expect(new URL(sharingHome ?? "").href).toBe(home.href);
    const imageUrl = await head
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const image = new URL(imageUrl ?? "");
    expect(image.origin).toBe(home.origin);
    for (const [name, content] of Object.entries({
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": description,
      "twitter:image": image.href,
    })) {
      await expect(head.locator(`meta[name="${name}"]`)).toHaveAttribute(
        "content",
        content ?? "",
      );
    }

    for (const [selector, mime] of [
      ['link[rel="icon"][type="image/svg+xml"]', "image/svg+xml"],
      ['link[rel="icon"][sizes="192x192"]', "image/png"],
      ['link[rel="apple-touch-icon"][sizes="180x180"]', "image/png"],
    ] as const) {
      const href = await head.locator(selector).getAttribute("href");
      expect(href).toBeTruthy();
      const icon = await request.get(href ?? "");
      expect(icon.ok()).toBe(true);
      expect(icon.headers()["content-type"]).toContain(mime);
    }

    const preview = await page.goto(image.pathname);
    expect(preview?.ok()).toBe(true);
    expect(preview?.headers()["content-type"]).toContain("image/jpeg");
    const dimensions = await page.locator("img").evaluate((element) => {
      if (!(element instanceof HTMLImageElement)) return null;
      return [element.naturalWidth, element.naturalHeight];
    });
    expect(dimensions).toEqual([1200, 630]);
  });
});
