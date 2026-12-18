import { expect, test, type Page } from "@playwright/test";
import type { openBuildStore } from "../src/features/build/local-store";
import { readBuildPrices } from "../src/features/build/pricing";
import { directStore, offer } from "../src/mocks/stores";
import { catalogClock } from "../src/mocks/catalog-clock";

declare const BuildModule: { openBuildStore: typeof openBuildStore };
declare const checkPrices: Parameters<typeof openBuildStore>[0];

const key = "kurotech:minha-build";
const saved = {
  formatVersion: 1,
  editRevision: 1,
  updatedAt: "2026-12-13T15:00:00.000Z",
  items: [
    {
      modelId: "ssd",
      quantity: 1,
      kind: "component",
      mode: "buy",
      offerId: "oferta-ssd",
    },
  ],
};
let script: string;
// Exercita a camada real no Chromium sem criar uma rota ou antecipar o painel de MB08.
test.beforeAll(async () => {
  const { build } = await import("vite");
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: "silent",
    build: {
      write: false,
      lib: {
        entry: "src/features/build/local-store.ts",
        name: "BuildModule",
        formats: ["iife"],
      },
    },
  });
  const output = Array.isArray(result) ? result[0] : result;
  const chunk = output && "output" in output ? output.output[0] : undefined;
  if (!chunk || chunk.type !== "chunk")
    throw Error("Módulo da montagem ausente");
  script = chunk.code;
});

async function open(page: Page) {
  await page.route("/mb05", (route) =>
    route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
  );
  await page.goto("/mb05");
  await page.addScriptTag({ content: script });
}

test("reabre a montagem, retém a escolha sem catálogo e recalcula preço e estoque", async ({
  page,
  context,
}) => {
  let price = 50000;
  const read = (input: unknown) =>
    readBuildPrices(
      {
        clock: catalogClock,
        load: async () =>
          price < 0
            ? null
            : {
                stores: [directStore("loja-a", "Loja A")],
                models: [
                  {
                    id: "ssd",
                    name: "SSD",
                    kind: "component",
                    role: "storage",
                    status: "published",
                  },
                ],
                offers: [
                  { ...offer("ssd", 1, price || 56000), inStock: price > 0 },
                ],
              },
      },
      input,
    );
  await page.exposeFunction("checkPrices", read);
  await open(page);
  const first = await page.evaluate(async (value) => {
    const store = BuildModule.openBuildStore(checkPrices);
    await store.save(value);
    return store.getSnapshot();
  }, saved);
  expect(first.prices).toMatchObject({ pc: { knownCents: 50000 } });
  await page.close();
  price = -1;
  const next = await context.newPage();
  await next.exposeFunction("checkPrices", read);
  await open(next);
  const resume = () =>
    next.evaluate(async () => {
      const store = BuildModule.openBuildStore(checkPrices);
      await store.ready;
      return store.getSnapshot();
    });
  expect(await resume()).toMatchObject({
    build: saved,
    prices: { status: "unavailable" },
  });
  price = 0;
  expect((await resume()).prices).toMatchObject({
    items: [{ status: "selection-unavailable" }],
  });
  price = 56000;
  expect((await resume()).prices).toMatchObject({ pc: { knownCents: 56000 } });
  expect(
    await next.evaluate(
      (k) => JSON.parse(localStorage.getItem(k) ?? "null"),
      key,
    ),
  ).toEqual(saved);
});

test("migra a amostra e protege versões desconhecidas e JSON inválido", async ({
  page,
}) => {
  await open(page);
  for (const raw of [
    JSON.stringify({
      formatVersion: 0,
      items: saved.items,
      updatedAt: saved.updatedAt,
    }),
    JSON.stringify({ ...saved, formatVersion: 2 }),
    "{",
  ]) {
    const result = await page.evaluate(
      async ({ key, raw, saved }) => {
        localStorage.setItem(key, raw);
        const store = BuildModule.openBuildStore(async () => ({
          status: "unavailable",
        }));
        const before = store.getSnapshot();
        await store.save(saved);
        return { before, stored: localStorage.getItem(key) };
      },
      { key, raw, saved },
    );
    if (raw.includes('"formatVersion":0')) {
      expect(result.before.build).toEqual({ ...saved, editRevision: 0 });
      expect(JSON.parse(result.stored ?? "null")).toEqual(saved);
    } else {
      expect(result.before.recovery).toBeTruthy();
      expect(result.stored).toBe(raw);
    }
  }
});

for (const method of ["getItem", "setItem"] as const) {
  test(
    "mantém a montagem na página se o navegador bloquear " + method,
    async ({ page }) => {
      await open(page);
      const result = await page.evaluate(
        async ({ key, saved, method }) => {
          localStorage.setItem(key, JSON.stringify(saved));
          const original = Storage.prototype[method];
          Storage.prototype[method] = () => {
            throw new DOMException(
              "Bloqueado",
              method === "getItem" ? "SecurityError" : "QuotaExceededError",
            );
          };
          const store = BuildModule.openBuildStore(async () => ({
            status: "unavailable",
          }));
          await store.save({ ...saved, editRevision: 2, items: [] });
          Reflect.set(Storage.prototype, method, original);
          return {
            snapshot: store.getSnapshot(),
            stored: JSON.parse(localStorage.getItem(key) ?? "null"),
          };
        },
        { key, saved, method },
      );
      expect(result.snapshot).toMatchObject({
        warning:
          "Sua build ficará disponível apenas enquanto esta página estiver aberta",
        build: { editRevision: 2, items: [] },
      });
      expect(result.stored).toEqual(saved);
    },
  );
}
