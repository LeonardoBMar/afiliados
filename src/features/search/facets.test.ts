import { facetLink } from "./facet-links";
import { it, expect } from "vitest";
import { createProductCatalog } from "../../mocks/products";
import { catalogClock } from "../../mocks/catalog-clock";
import { createCatalogSample } from "../../mocks/catalog-sample";
import { createSearchQuery } from "./queries";
import { readFilters, searchUrl, listUrl } from "./navigation";

function from(text: string) {
  const parsed = readFilters(new URLSearchParams(text));
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}
const search = createSearchQuery({
  load: async () => createProductCatalog(),
  clock: catalogClock,
});
it("combina alternativas e grupos e conta cada opção sem restringir o próprio grupo", async () => {
  const filters = from(
    "categoria=mouse&categoria=keyboard&marca=Vector&marca=Flux",
  );
  const result = await search("", undefined, filters);
  expect(result.items.map((i) => i.id)).toEqual(["vector-m2"]);
  expect(result.counts.marca).toMatchObject({ Axis: 1, Vector: 1, Flux: 0 });
  expect(result.counts.categoria).toMatchObject({
    mouse: 1,
    keyboard: 0,
    memory: 2,
  });
});
it("separa a marca do chip com evidência e não deduz atributos ausentes", async () => {
  const options = from("categoria=placa-de-video&marca=ASUS&chip=NVIDIA");
  expect((await search("", undefined, options)).items.map((i) => i.id)).toEqual(
    ["gpu-4060"],
  );
  expect(
    (
      await search("", undefined, from("geracao=DDR5&capacidade=32 GB"))
    ).items.map((i) => i.id),
  ).toEqual(["flux-d32"]);
});
it("preserva filtros e página na prévia e reinicia ao refinar sem vazar contexto privado", () => {
  const f = from(
    "marca=Axis&tipo=peripheral&pagina=2&ordem=nome&origem=x&build=privada",
  );
  const url = searchUrl("gpu", "id", undefined, f);
  expect(url).toContain("pagina=2");
  expect(url).not.toContain("privada");
  expect(from(url.split("?")[1]!)).toEqual(f);
  expect(listUrl("gpu", f)).not.toContain("pagina=");
  for (const text of [
    "pagina=0",
    "pagina=1.5",
    "pagina=2&pagina=3",
    "tipo=inválido",
    "marca=",
  ])
    expect(readFilters(new URLSearchParams(text)).success).toBe(false);
});
it("aplica limites inclusivos e conta lojas após recalcular o preço", async () => {
  const result = await search(
    "RTX4060",
    undefined,
    from("loja=loja-b&precoMin=1899&precoMax=1899"),
  );
  expect(result.items.map((i) => i.id)).toEqual(["gpu-4060"]);
  expect(result.storeCounts).toMatchObject({ "loja-a": 0, "loja-b": 1 });
});
it("ordena pelo percentual comprovado da oferta escolhida", async () => {
  const r = await search("", undefined, from("ordem=desconto"));
  expect(r.items.slice(0, 2).map((i) => i.id)).toEqual([
    "vector-m2",
    "quartz-g8",
  ]);
  expect(
    (await search("quartz", undefined, from("loja=pulso"))).items[0]
      ?.referenceCents,
  ).toBeUndefined();
});
it("pagina sem lacunas e com identidade estável sob permutação", async () => {
  const sample = createCatalogSample();
  const read = createSearchQuery({
    load: async () => sample,
    clock: catalogClock,
  });
  const page = (n: number) =>
    read("", undefined, from("tipo=component&ordem=nome&pagina=" + n));
  const first = await page(1);
  expect(first.items).toHaveLength(24);
  expect(first.total).toBe(sample.models.length);
  const ids: string[] = [];
  for (let n = 1; n <= Math.ceil(first.total / 24); n++) {
    sample.models.reverse();
    sample.offers.reverse();
    ids.push(...(await page(n)).items.map((i) => i.id));
  }
  expect(ids).toEqual(
    sample.models
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id),
      )
      .map((i) => i.id),
  );
});
it("mantém atributos comuns e avisa quando a categoria invalida um filtro", () => {
  const before = from(
    "categoria=memory&categoria=storage&capacidade=32+GB&geracao=DDR5&marca=Flux",
  );
  const link = facetLink("", before, "categoria", "memory");
  expect(link.href).toContain("#criterios-atualizados");
  const url = new URL(link.href, "https://example.org");
  expect(url.searchParams.get("geracao")).toBeNull();
  expect(url.searchParams.get("capacidade")).toBe("32 GB");
  expect(url.searchParams.get("marca")).toBe("Flux");
});
it("combina a categoria reconhecida com as escolhas da URL", async () => {
  const r = await search("mouse", undefined, from("categoria=keyboard"));
  expect(r.items.map((i) => i.id).sort()).toEqual(["axis-k75", "vector-m2"]);
  expect(r.counts.categoria?.mouse).toBe(1);
  expect(
    (await search("ram ddr5 32gb", undefined, from("capacidade=16+GB"))).items,
  ).toHaveLength(2);
});
it("não oferece desconto sem referência nem aceita atributos desconhecidos", async () => {
  const r = await search("RTX4060", undefined, from("ordem=desconto"));
  expect(r.filters.order).toBeUndefined();
  expect(
    (await search("", undefined, from("categoria=keyboard&layout=ABNT2")))
      .total,
  ).toBe(0);
  expect(
    (await search("", undefined, from("categoria=computador&gpu=RTX"))).total,
  ).toBe(0);
});
it("preserva marcas válidas ao recuperar filtros", () => {
  const r = readFilters(
    new URLSearchParams("marca=ASUS&tipo=errado&geracao=DDR5"),
  );
  if (r.success) throw Error("tipo inválido");
  expect(r.recovered?.facets).toEqual({ marca: ["ASUS"], geracao: ["DDR5"] });
});
it("considera categorias do texto ao remover atributos incompatíveis", () => {
  const added = facetLink("ram", from("geracao=DDR5"), "categoria", "storage");
  expect(added.href).toContain("geracao=DDR5");
  expect(added.href).not.toContain("#criterios");
  const removed = facetLink(
    "ram ddr5 32gb",
    from("categoria=storage"),
    "categoria",
    "memory",
  );
  expect(removed.href).toContain("#criterios-atualizados");
  expect(removed.href).not.toContain("ddr5");
  expect(removed.href).toContain("capacidade=32+GB");
});
it("reconhece a ficha de periféricos e PCs somente com a evidência estruturada", async () => {
  const data = createProductCatalog();
  const source = { kind: "manufacturer" as const, reference: "Ficha simulada" };
  for (const m of data.models)
    if ("kind" in m) {
      if (m.category === "keyboard")
        m.technical = {
          layout: { value: "ABNT2", source },
          switchType: { value: "linear", source },
        };
      if (m.kind === "desktop")
        m.technical = { graphics: { value: "RTX", source } };
    }
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  expect(
    (await read("", undefined, from("layout=ABNT2&switch=linear"))).items.map(
      (m) => m.id,
    ),
  ).toEqual(["axis-k75"]);
  expect(
    (await read("", undefined, from("gpu=RTX"))).items.map((m) => m.id),
  ).toEqual(["atlas-g"]);
});
it("combina subcategorias do texto com outra categoria", async () => {
  const r = await search("SSD", undefined, from("categoria=mouse"));
  expect(r.items.map((i) => i.id)).toEqual(
    expect.arrayContaining(["nova-x4", "vector-m2"]),
  );
  expect(
    (await search("SSD")).items.every((i) => i.category === "storage"),
  ).toBe(true);
});
it("mantém capacidade e remove geração implícita sem RAM explícita", () => {
  const link = facetLink("ddr5 32gb", {}, "categoria", "storage");
  expect(link.href).toContain("#criterios-atualizados");
  expect(link.href).not.toContain("ddr5");
  expect(link.href).toContain("capacidade=32+GB");
});
