import { expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { catalogClock, createCatalog } from "@/mocks/catalog";
import { graphicsEvidence } from "@/mocks/offer-evidence";
import { createSearchCatalog } from "@/mocks/products";
import { discount } from "./facets";
import { createSearchQuery, markHighlights } from "./queries";
import { filterPreview, filterPreviewSchema } from "./result-schemas";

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
it("usa o perfil padrão da vitrine mesmo com evidências fora de ordem", async () => {
  const catalog = createSearchCatalog();
  for (const tower of catalog.configurations) tower.profiles.reverse();
  const read = createSearchQuery({
    load: async () => catalog,
    clock: catalogClock,
  });
  const result = await read("cs2");
  expect(result.items.find((item) => item.id === "torre-a")).toMatchObject({
    fps: 100,
    preset: "baixo",
  });
  const cpu = catalog.models.find((m) => m.id === "cpu");
  if (!cpu) throw Error("CPU ausente");
  cpu.status = "archived";
  expect((await read("cs2")).items.some((item) => item.id === "torre-a")).toBe(
    false,
  );
});
const search = createSearchQuery({
  load: async () => createSearchCatalog(),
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
it("localiza categorias básicas em português sem atributos técnicos presumidos", async () => {
  const data = createSearchCatalog();
  data.models.push(
    {
      id: "nova-a",
      familyId: "linha-a",
      name: "Nova A",
      status: "published",
      kind: "peripheral",
      category: "iem",
    },
    {
      id: "nova-b",
      familyId: "linha-b",
      name: "Nova B",
      status: "published",
      kind: "accessory",
      category: "thermal-paste",
    },
  );
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const phones = await read("fone");
  const paste = await read("pasta térmica");
  expect(phones.items).toMatchObject([{ id: "nova-a", category: "iem" }]);
  expect(paste.items).toMatchObject([
    { id: "nova-b", category: "thermal-paste" },
  ]);
  expect(phones.items[0]?.attributes).toStrictEqual({});
  expect(paste.items[0]?.attributes).toStrictEqual({});
});
it("distingue preço pendente, publicação e correção opcional", async () => {
  const data = createSearchCatalog();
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
  const data = createSearchCatalog();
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
  const data = createSearchCatalog();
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

it("sem texto oferece mais de quatro modelos e descarta ofertas vencidas sem ocultar a peça na busca livre", async () => {
  const data = createSearchCatalog();
  for (const offer of data.offers)
    if (offer.modelId === "gpu-4060")
      offer.sourceExpiresAt = catalogClock().toISOString();
  const query = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const { items } = await query("", undefined, { offersOnly: true });
  expect(items.length).toBeGreaterThan(4);
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  expect(
    items.every(
      (i) => i.pixCents && i.id !== "gpu-4060" && i.kind !== "configuration",
    ),
  ).toBe(true);
  expect((await query("RTX4060")).items).toContainEqual(
    expect.objectContaining({ id: "gpu-4060", pixCents: undefined }),
  );
});

it("exige cobertura diária autorizada e cupom vigente da oferta representativa", async () => {
  const data = createSearchCatalog();
  const best = (await search("RTX4060")).items[0]!;
  const daily = Array.from({ length: 90 }, (_, i) => ({
    date: new Date(catalogClock().getTime() - (i + 1) * 86400000)
      .toISOString()
      .slice(0, 10),
    minimumCents: best.pixCents,
  }));
  const history = {
    authorized: true,
    coverage: "Duas lojas monitoradas",
    daily,
  };
  const proof = {
    modelId: best.id,
    quantity: 1,
    payment: "pix",
    history,
    coupon: {
      offerId: best.offerId,
      verifiedAt: "2026-12-13T14:00:00Z",
      expiresAt: "2026-12-13T16:00:00Z",
    },
  };
  const query = createSearchQuery({
    load: async () => ({ ...data, evidence: [proof] }),
    clock: catalogClock,
  });
  const filter = { facets: { beneficio: ["minima-90"] } };
  const result = await query("RTX4060", undefined, filter);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]?.benefits).toEqual([
    "cupom",
    "minima-30",
    "minima-90",
  ]);
  expect(result.counts.beneficio?.cupom).toBe(1);
  const midnight = Date.parse("2026-12-14T03:00:00Z");
  function searchAt(timestamp: number) {
    return createSearchQuery({
      load: async () => ({ ...data, evidence: [proof] }),
      clock: () => new Date(timestamp),
    })("RTX4060", undefined, filter);
  }
  expect((await searchAt(midnight - 1)).total).toBe(1);
  expect((await searchAt(midnight)).total).toBe(0);
  for (const day of daily.slice(0, 30)) day.minimumCents = best.pixCents! + 1;
  expect((await query("RTX4060")).items[0]?.benefits).toEqual([
    "cupom",
    "minima-90",
  ]);
  for (const day of daily.slice(0, 30)) day.minimumCents = best.pixCents;
  proof.coupon.expiresAt = catalogClock().toISOString();
  daily.pop();
  expect((await query("RTX4060")).items[0]?.benefits).toEqual(["minima-30"]);
  expect((await query("RTX4060", undefined, filter)).total).toBe(0);
  daily[1]!.date = daily[0]!.date;
  expect((await query("RTX4060")).items[0]?.benefits).toBeUndefined();
  daily[1]!.date = "2026-12-11";
  daily[1]!.minimumCents = 1;
  expect((await query("RTX4060")).items[0]?.benefits).toBeUndefined();
  daily[1]!.minimumCents = best.pixCents;
  history.authorized = false;
  expect((await query("RTX4060")).items[0]?.benefits).toBeUndefined();
  history.authorized = true;
  proof.quantity = 2;
  expect((await query("RTX4060")).items[0]?.benefits).toBeUndefined();
});

it.each([false, true])(
  "separa a prova de cada loja da série do modelo, inversão %s",
  async (reverse) => {
    const data = createSearchCatalog();
    const { modelId, proofs, evidence } = graphicsEvidence(data.offers);
    if (reverse) evidence.reverse();
    const query = createSearchQuery({
      load: async () => ({ ...data, evidence }),
      clock: catalogClock,
    });
    for (const store of ["loja-a", "loja-b"]) {
      const result = await query("RTX4060", undefined, {
        stores: [store],
        facets: { beneficio: ["cupom"] },
      });
      const gpu = markHighlights(result.items, [
        proofs[0]!.coupon.offerId,
      ]).find((i) => i.id === modelId);
      expect(gpu?.benefits).toEqual(
        store === "loja-b" ? ["cupom", "minima-30"] : ["cupom"],
      );
      expect(result.storeCounts["loja-b"]).toBe(1);
      expect(!!gpu?.highlight).toBe(gpu?.offerId === proofs[0]!.coupon.offerId);
    }
  },
);
