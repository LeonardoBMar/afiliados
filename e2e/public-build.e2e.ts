import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { findDemoMarker } from "./demo-markers";

test("mantém as simulações fora da Home, páginas pré-renderizadas e JavaScript público", async ({
  request,
}) => {
  const home = await request.get("/");
  expect(home.ok()).toBe(true);
  expect(findDemoMarker(await home.text()), "HTML da Home").toBeUndefined();

  // Só respostas públicas pré-renderizadas, sem inspecionar código privado do servidor.
  const root = ".next/server/app";
  const responses = await readdir(root, { recursive: true });
  expect(responses).toContain("index.html");
  for (const file of responses) {
    if (!/\.(html|rsc|body)$/.test(file)) continue;
    const content = await readFile(`${root}/${file}`, "utf8");
    expect(findDemoMarker(content), file).toBeUndefined();
  }
  // Inclui outras rotas e módulos sob demanda, mesmo sem requisição pela Home.
  const scripts = (await readdir(".next/static", { recursive: true })).filter(
    (file) => file.endsWith(".js"),
  );
  expect(scripts.length).toBeGreaterThan(0);

  for (const file of scripts) {
    const url = `/_next/static/${file.replaceAll("\\", "/")}`;
    const response = await request.get(url);
    expect(response.ok(), `Falha ao baixar ${url}`).toBe(true);
    const body = await response.text();
    expect(findDemoMarker(body), url).toBeUndefined();
  }
});
