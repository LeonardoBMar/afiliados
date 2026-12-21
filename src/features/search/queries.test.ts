import { filterPreview, filterPreviewSchema } from "./result-schemas";
import { discount } from "./facets";
import { expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { createCatalog, catalogClock } from "../../mocks/catalog";
import { createSearchQuery } from "./queries";
import { createProductCatalog } from "../../mocks/products";
it.each(["cs2", "valorant"])(
  "exige evidência para resultados de %s e distingue preço da torre",
  async (game) => {
    const result = await search(game);
    expect(result.game).toBe(game);
    expect(result.items).toHaveLength(4);
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "configuration",
          id: "torre-a",
          revision: 1,
          pixCents: 442000,
        }),
        expect.objectContaining({
          kind: "desktop",
          id: "atlas-g",
          pixCents: 475000,
        }),
      ]),
    );
    expect(result.items.every((item) => item.summary?.includes("1080p"))).toBe(
      true,
    );
    expect(JSON.stringify(result)).not.toContain("https:");
    expect((await search("configurações")).items).toHaveLength(3);
    expect((await search("pc montado")).items).toHaveLength(1);
  },
);
const search = createSearchQuery({
  load: async () => createProductCatalog(),
  clock: catalogClock,
});
it.each([
  ["RTX4060", "gpu-4060"],
  ["4060 ti", "gpu-4060-ti"],
  ["r5 5600", "cpu-5600"],
  ["gpu", "video-b"],
  ["mouse sem fio", "vector-m2"],
  ["mouse até 300", "vector-m2"],
  ["até 300", "vector-m2"],
  ["teclado", "axis-k75"],
  ["acessórios", "arc-desk"],
  ["NVIDIA", "gpu-4060"],
  ["ssd 1 tera", "nova-x4"],
  ["ram ddr5 32gb", "flux-d32"],
])("localiza %s sem depender de montagem", async (term, id) => {
  expect((await search(term)).items.map((item) => item.id)).toContain(id);
});
it("distingue preço pendente, publicação e correção opcional", async () => {
  const data = createProductCatalog();
  data.offers = data.offers.filter((o) => o.modelId !== "gpu-4060-ti");
  const search = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const result = await search("4060 ti");
  expect(result.items).toMatchObject([
    { id: "gpu-4060-ti", pixCents: undefined },
  ]);
  expect((await search("4060 ti até 3000")).items).toEqual([]);
  expect(await search("ryzem 5600")).toMatchObject({
    query: "ryzem 5600",
    correction: "Ryzen 5600",
    items: [],
  });
  expect((await search("Ryzen 5600")).items[0]?.id).toBe("cpu-5600");
  expect((await search("ryzem 9600")).correction).toBeUndefined();
});

it("valida antes da leitura, reaproveita o catálogo e não confunde zero resultados com explorar tudo", async () => {
  const data = createCatalog();
  const load = vi.fn(async () => data);
  const search = createSearchQuery({ load, clock: catalogClock });
  await expect(search(["ssd"])).rejects.toThrow(ZodError);
  expect(load).not.toHaveBeenCalled();
  expect((await search("SSD 1 tera")).items).toMatchObject([
    { id: "storage", familyId: "series-storage", pixCents: 65000 },
  ]);
  expect((await search("nada encontrado")).items).toEqual([]);
  expect((await search("")).items).toHaveLength(13);
  expect((await search("até 300")).items).toEqual([]);
  data.models.push(data.models[0]!);
  await expect(search("")).rejects.toThrow(ZodError);
});

it("oferece apenas marcas publicadas e exige evidência de jogo dos PCs", async () => {
  const data = createProductCatalog();
  for (const model of data.models) {
    if (model.brand === "Arc") model.status = "archived";
    if ("kind" in model && model.kind === "desktop") delete model.profiles;
  }
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const result = await read("");
  expect(result.brands).toContain("NVIDIA");
  expect(result.brands).not.toContain("Arc");
  expect(result.items.some((i) => i.id === "arc-desk")).toBe(false);
  expect((await read("cs2")).items.some((i) => i.kind === "desktop")).toBe(
    false,
  );
  expect((await read("rtx4060")).items[0]).toMatchObject({
    brand: "ASUS",
    category: "graphics",
    store: expect.any(String),
  });
});
it("separa produtos e revisões de configuração com o mesmo ID e valida antes da leitura", async () => {
  const data = createProductCatalog();
  data.configurations[0]!.id = "gpu-4060";
  const load = vi.fn(async () => data);
  const read = createSearchQuery({ load, clock: catalogClock });
  await expect(read("", { item: ["cpu", "cpu"] })).rejects.toThrow(ZodError);
  await expect(read("", { item: "cpu", revisao: ["1"] })).rejects.toThrow(
    ZodError,
  );
  expect(load).not.toHaveBeenCalled();
  expect(
    (await read("", { item: "gpu-4060", revisao: "1" })).items,
  ).toMatchObject([{ kind: "configuration", revision: 1 }]);
  expect((await read("", { item: "gpu-4060" })).items).toMatchObject([
    { kind: "component" },
  ]);
  expect((await read("", { item: "gpu-4060", revisao: "2" })).items).toEqual(
    [],
  );
});
it.each([
  ["Teclado", "keyboard", 1],
  ["PC montado", "computador", 1],
  ["Acessórios", "accessory", 2],
  ["Configurações", "configuration", 3],
] as const)(
  "reconhece a categoria %s oferecida nas sugestões",
  async (term, category, count) => {
    const result = await search(term);
    expect(result.criteria.category).toBe(category);
    expect(result.items).toHaveLength(count);
  },
);
it("separa ausência de texto, limite e estoque e projeta só os filtros", async () => {
  expect((await search("zzzxyz")).emptyReason).toBe("text");
  expect((await search("mouse até 1")).emptyReason).toBe("filters");
  const result = await search("RTX4060");
  expect(filterPreview(result)).not.toHaveProperty("items");
  expect(filterPreviewSchema.safeParse(result).success).toBe(false);
  const item = result.items[0];
  if (!item) throw new Error();
  expect(discount({ ...item, referenceCents: 100, pixCents: 90 })).toBe(0.1);
  expect(discount({ ...item, referenceCents: undefined })).toBe(0);
});
