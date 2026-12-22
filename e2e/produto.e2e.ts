import { expect, test } from "@playwright/test";

test("o detalhe simulado não existe na produção nem no sitemap", async ({
  request,
}) => {
  const page = await request.get("/produto/gpu-4060");
  expect(page.status()).toBe(404);
  expect(await page.text()).not.toContain("GeForce RTX 4060");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    "/produto/",
  );
});
