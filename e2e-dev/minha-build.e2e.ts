import { expect, test, type Page } from "@playwright/test";
import type { openBuildStore } from "../src/features/build/local-store";
import { readBuildPrices } from "../src/features/build/pricing";
import { diskCatalog, savedDiskBuild } from "../src/mocks/build";
import { catalogClock } from "../src/mocks/catalog-clock";

declare const BuildModule: { openBuildStore: typeof openBuildStore };
declare const checkPrices: Parameters<typeof openBuildStore>[0];

const key = "kurotech:minha-build";
const saved = savedDiskBuild();
let script: string;
// Controla a fonte de preços no Chromium sem criar uma rota de teste.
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

test(
  "E2E-11 @build-reopen reabre a montagem, retém a escolha sem catálogo e recalcula preço e estoque",
  { tag: "@smoke" },
  async ({ page, context }) => {
    let price = 50000;
    const read = (input: unknown, previous: unknown) =>
      readBuildPrices(
        {
          clock: catalogClock,
          load: async () =>
            price < 0 ? null : diskCatalog(price || 56000, price > 0),
        },
        input,
        previous,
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
    expect((await resume()).prices).toMatchObject({
      pc: { knownCents: 56000 },
    });
    expect(
      await next.evaluate(
        (k) => JSON.parse(localStorage.getItem(k) ?? "null"),
        key,
      ),
    ).toEqual(saved);
  },
);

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

type Store = ReturnType<typeof openBuildStore>;
declare const localBuild: Store;
declare const editBuild: ReturnType<Store["editor"]>;

async function openTab(page: Page, locks: boolean) {
  await open(page);
  await page.evaluate((enabled) => {
    if (!enabled)
      Object.defineProperty(navigator, "locks", { value: undefined });
    else if (!navigator.locks) throw Error("Web Locks ausente");
    const store = BuildModule.openBuildStore(async () => ({
      status: "unavailable",
    }));
    const edit = store.editor({
      clock: () => new Date("2026-12-18T12:00:00Z"),
      modelFor: (id) => ({ role: id === "memory" ? "memory" : "storage" }),
    });
    Object.assign(globalThis, { localBuild: store, editBuild: edit });
  }, locks);
}
for (const locks of [true, false]) {
  test(
    "E2E-12 " +
      (locks ? "@concurrent-locks" : "@concurrent-fallback") +
      " preserva adições, reconcilia quantidades e reabre " +
      (locks ? "com Web Locks" : "sem Web Locks"),
    { tag: "@smoke" },
    async ({ page, context }) => {
      const other = await context.newPage();
      await Promise.all([openTab(page, locks), openTab(other, locks)]);
      const add = (target: Page, modelId: string) =>
        target.evaluate(
          async (id) =>
            (
              await editBuild({
                type: "add",
                item: {
                  kind: "component",
                  mode: "buy",
                  quantity: 1,
                  modelId: id,
                },
              })
            ).status,
          modelId,
        );
      expect(await add(page, "ssd")).toBe("applied");
      const revision = (target: Page) =>
        target.evaluate(() => localBuild.getSnapshot().build.editRevision);
      await expect.poll(() => revision(other), { timeout: 3000 }).toBe(1);
      expect(await add(other, "memory")).toBe("applied");
      await expect.poll(() => revision(page)).toBe(2);
      const base = await page.evaluate(() => localBuild.getSnapshot().build);
      await other.evaluate(async () => {
        await editBuild({ type: "quantity", modelId: "ssd", quantity: 2 });
      });
      await expect.poll(() => revision(page)).toBe(3);
      const conflict = await page.evaluate(async (before) => {
        const response = await editBuild(
          { type: "quantity", modelId: "ssd", quantity: 3 },
          before,
        );
        if (response.status !== "confirmation") throw Error(response.status);
        await response.decide("cancel");
        return response.previous?.quantity;
      }, base);
      expect(conflict).toBe(2);
      await other.close();
      await page.close();
      const reopened = await context.newPage();
      await openTab(reopened, locks);
      expect(
        await reopened.evaluate(() => localBuild.getSnapshot().build),
      ).toMatchObject({
        editRevision: 3,
        items: [
          { modelId: "ssd", quantity: 2 },
          { modelId: "memory", quantity: 1 },
        ],
      });
    },
  );
}

test(
  "E2E-12 @write-failure falha de gravação mantém a intenção em memória e o original na outra aba",
  { tag: "@smoke" },
  async ({ page, context }) => {
    const other = await context.newPage();
    await Promise.all([openTab(page, false), openTab(other, false)]);
    await page.evaluate(async () => {
      await editBuild({
        type: "add",
        item: { kind: "component", mode: "buy", quantity: 1, modelId: "ssd" },
      });
    });
    await expect
      .poll(() =>
        other.evaluate(() => localBuild.getSnapshot().build.editRevision),
      )
      .toBe(1);
    const local = await other.evaluate(async () => {
      const setItem = Storage.prototype.setItem;
      try {
        Storage.prototype.setItem = () => {
          throw new DOMException("bloqueado", "QuotaExceededError");
        };
        await editBuild({ type: "quantity", modelId: "ssd", quantity: 3 });
        return localBuild.getSnapshot();
      } finally {
        Storage.prototype.setItem = setItem;
      }
    });
    expect(local.warning).toBeTruthy();
    expect(local.build.items[0]?.quantity).toBe(3);
    await page.evaluate(async () => {
      await editBuild({ type: "quantity", modelId: "ssd", quantity: 2 });
    });
    await other.evaluate(() => localBuild.refresh());
    expect(
      await other.evaluate(
        () => localBuild.getSnapshot().build.items[0]?.quantity,
      ),
    ).toBe(3);
    await other.close();
    const fresh = await context.newPage();
    await openTab(fresh, false);
    expect(
      await fresh.evaluate(() => localBuild.getSnapshot().build),
    ).toMatchObject({ editRevision: 2, items: [{ quantity: 2 }] });
  },
);
