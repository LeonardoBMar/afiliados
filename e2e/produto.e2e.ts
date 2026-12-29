import { expect, test } from "@playwright/test";

test("o detalhe simulado não existe na produção nem no sitemap", async ({
  request,
}) => {
  expect((await request.get("/produto/saida-simulada")).status()).toBe(404);
  expect(
    (await request.post("/api/produto/reconferencia", { data: {} })).status(),
  ).toBe(404);
  for (const [id, name] of [
    ["gpu-4060", "GeForce RTX 4060"],
    ["atlas-g", "Atlas G"],
  ] as const) {
    const page = await request.get(`/produto/${id}`, { maxRedirects: 0 });
    expect(page.status()).toBe(404);
    expect(await page.text()).not.toContain(name);
  }
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    "/produto/",
  );
});
