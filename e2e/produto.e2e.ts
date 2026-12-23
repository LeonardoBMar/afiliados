import { expect, test } from "@playwright/test";

test("o detalhe simulado não existe na produção nem no sitemap", async ({
  request,
}) => {
  expect((await request.get("/produto/saida-simulada")).status()).toBe(404);
  expect(
    (await request.post("/api/produto/reconferencia", { data: {} })).status(),
  ).toBe(404);
  const page = await request.get("/produto/gpu-4060");
  expect(page.status()).toBe(404);
  expect(await page.text()).not.toContain("GeForce RTX 4060");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    "/produto/",
  );
});
