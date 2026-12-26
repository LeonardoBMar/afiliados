import { expect, test } from "@playwright/test";

test("exclui a demonstração, seus links e sua entrada no sitemap público", async ({
  page,
  request,
}) => {
  const response = await request.get("/modo-guiado");
  expect(response.status()).toBe(404);
  for (const path of [
    "/modo-guiado?jogo=cs2&guiadoCenario=available",
    "/modo-guiado/compartilhamento",
    "/bancada",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  expect(
    (await request.post("/api/bancada/reconferencia", { data: {} })).status(),
  ).toBe(404);
  const consultation = await request.post("/api/modo-guiado/consulta", {
    data: {},
  });
  expect(consultation.status()).toBe(404);

  expect(
    (await request.get("/modo-guiado/saida", { maxRedirects: 0 })).status(),
  ).toBe(404);
  expect(
    (
      await request.post("/api/modo-guiado/reconferencia", { data: {} })
    ).status(),
  ).toBe(404);

  expect(
    (await request.post("/api/modo-guiado/metricas", { data: {} })).status(),
  ).toBe(404);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  const paths = Array.from(
    (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    ([, url]) => new URL(url ?? "").pathname,
  ).sort();
  expect(paths).toEqual(["/", "/como-funciona", "/sobre", "/transparencia"]);

  for (const path of [...paths, "/privacidade", "/termos"]) {
    await page.goto(path);
    await expect(page.locator('a[href*="/modo-guiado"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/bancada"]')).toHaveCount(0);
  }
});
