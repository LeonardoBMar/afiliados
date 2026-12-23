import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false, userAgent: "Twitterbot/1.0" });

test(
  "a Home de demonstração e o catálogo de desenvolvimento ficam fora da indexação",
  { tag: "@smoke" },
  async ({ page, request }) => {
    for (const path of [
      "/",
      "/?jogo=valorant",
      "/busca",
      "/busca?q=RTX4060&marca=ASUS",
      "/busca?categoria=cpu&origem=guiado",
      "/design-system",
      "/design-system/radar",
    ]) {
      const response = await page.goto(path);
      expect(response?.ok()).toBe(true);
      expect(response?.headers()["x-robots-tag"]).toBeUndefined();
      await expect(page.locator('head meta[name="robots"]')).toHaveAttribute(
        "content",
        "noindex, nofollow",
      );
    }

    const robots = await request.get("/robots.txt");
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain("Disallow: /");
    expect(await robots.text()).not.toContain("Sitemap:");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).not.toContain("<loc>");
  },
);
