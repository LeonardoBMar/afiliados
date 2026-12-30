import { expect, it } from "vitest";
import { catalogClock } from "../../mocks/catalog-clock";
import { createCatalogSample } from "../../mocks/catalog-sample";
import { createPeripheralCatalog } from "../../mocks/peripheral-catalog";
import { createSearchCatalog } from "../../mocks/products";
import { desktopFilters, facetLink } from "./facet-links";
import { listUrl, readFilters, searchUrl } from "./navigation";
import { createSearchQuery } from "./queries";

function from(text: string) {
  const parsed = readFilters(new URLSearchParams(text));
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}
const search = createSearchQuery({
  load: async () => createSearchCatalog(),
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
it("preserva o tipo de PC escolhido ao abrir a categoria", () => {
  const selected = desktopFilters(from("tipo=desktop&tipo=component"));
  expect(selected.facets?.tipo).toEqual(["desktop"]);
  expect(facetLink("", selected, "categoria", "computador").href).toBe(
    "/busca?tipo=desktop",
  );
});

it("abre a categoria de PCs com filtros compatíveis sem origem ou página", () => {
  const filters = from(
    "categoria=keyboard&tipo=peripheral&layout=ABNT2&loja=loja-a&precoMax=5000&ordem=nome&estoque=1&pagina=2",
  );
  expect(listUrl("", desktopFilters(filters))).toBe(
    "/busca?loja=loja-a&precoMax=5000&estoque=1&categoria=computador&ordem=nome",
  );
  expect(filters.facets?.categoria).toEqual(["keyboard"]);
});

it("retira apenas critérios exclusivos ao sair de PCs montados", () => {
  const filters = from(
    "categoria=computador&montagem=Parcial&cpu=Ryzen&finalidade=Estudo&loja=loja-a&precoMax=5000&ordem=nome&estoque=1&marca=Atlas&pagina=2",
  );
  const link = facetLink("Atlas", filters, "categoria", "computador");
  const url = new URL(link.href, "https://example.org");
  expect(url.hash).toBe("#criterios-atualizados");
  expect(url.searchParams.get("q")).toBe("Atlas");
  expect(from(url.search)).toEqual(
    from("loja=loja-a&precoMax=5000&ordem=nome&estoque=1&marca=Atlas"),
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
  const data = createSearchCatalog();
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

const peripheralSearch = createSearchQuery({
  load: async () => createPeripheralCatalog(),
  clock: catalogClock,
});

it("filtra periféricos das quatro categorias pelos atributos existentes sem aceitar desconhecidos", async () => {
  const mouse = await peripheralSearch(
    "",
    undefined,
    from(
      "categoria=mouse&peso=58+g&conexao=Sem+fio+2%2C4+GHz&taxa-consulta=4000+Hz",
    ),
  );
  expect(mouse.items.map((item) => item.id)).toEqual(["vector-m2"]);
  expect(mouse.counts.peso).toMatchObject({ "58 g": 1 });
  expect(
    (
      await peripheralSearch(
        "",
        undefined,
        from("categoria=mouse&taxa-consulta=1000+Hz"),
      )
    ).items.map((item) => item.id),
  ).toEqual(["vector-m2-wired"]);

  const headsetWireless = await peripheralSearch(
    "",
    undefined,
    from(
      "categoria=headset&conexao=Sem+fio+2%2C4+GHz&peso=265+g&microfone=Destac%C3%A1vel&bateria=40+h",
    ),
  );
  expect(headsetWireless.items.map((item) => item.id)).toEqual(["echo-h7"]);
  const headsetAbsent = await peripheralSearch(
    "",
    undefined,
    from("categoria=headset&microfone=Ausente&bateria=Ausente"),
  );
  expect(headsetAbsent.items.map((item) => item.id)).toEqual(["echo-h7-wired"]);

  const monitor = await peripheralSearch(
    "",
    undefined,
    from(
      "categoria=monitor&diagonal=27+polegadas&resolucao=2560x1440&painel=IPS&taxa=180+Hz&sincronizacao=FreeSync+Premium",
    ),
  );
  expect(monitor.items.map((item) => item.id)).toEqual(["horizon-27q"]);
  expect(
    (
      await peripheralSearch(
        "",
        undefined,
        from(
          "categoria=monitor&diagonal=24.5+polegadas&resolucao=1920x1080&painel=VA&taxa=240+Hz&sincronizacao=G-Sync+Compatible",
        ),
      )
    ).items.map((item) => item.id),
  ).toEqual(["horizon-24f"]);

  const keyboard = await peripheralSearch(
    "",
    undefined,
    from(
      "categoria=keyboard&layout=ABNT2&switch=Magn%C3%A9tico&tamanho=75%25&conexao=Com+fio+USB-C&rapid-trigger=Presente",
    ),
  );
  expect(keyboard.items.map((item) => item.id)).toEqual(["axis-k75"]);
  expect(
    (
      await peripheralSearch(
        "",
        undefined,
        from("categoria=keyboard&rapid-trigger=Ausente"),
      )
    ).items.map((item) => item.id),
  ).toEqual(["axis-k75-tkl"]);

  const shared = await peripheralSearch(
    "",
    undefined,
    from("conexao=Sem+fio+2%2C4+GHz"),
  );
  expect(shared.items.map((item) => item.id).sort()).toEqual([
    "axis-k75-tkl",
    "echo-h7",
    "vector-m2",
  ]);
  const serialized = listUrl("", shared.filters);
  expect(from(serialized.split("?")[1] ?? "")).toEqual(shared.filters);
});

it.each([
  ["categoria", "mouse", "categoria=mouse&peso=58+g", ""],
  ["categoria", "hub", "tipo=peripheral&peso=58+g", "categoria=hub"],
  ["categoria", "mouse", "tipo=accessory", "categoria=mouse"],
  ["tipo", "accessory", "categoria=mouse&peso=58+g", "tipo=accessory"],
  [
    "tipo",
    "peripheral",
    "tipo=peripheral&tipo=accessory&layout=ANSI",
    "tipo=accessory",
  ],
  ["tipo", "peripheral", "categoria=hub", "tipo=peripheral"],
] as const)(
  "limpa %s ao alternar %s com %s",
  (key, value, initial, expected) => {
    const common = "precoMax=300&loja=pulso&marca=Arc";
    const link = facetLink("", from(initial + "&" + common), key, value);
    const url = new URL(link.href, "https://example.org");
    expect(url.hash).toBe("#criterios-atualizados");
    expect(from(url.search)).toEqual(from(expected + "&" + common));
  },
);

it.each([
  ["mouse", "categoria=keyboard&peso=74+g"],
  ["acessórios", "categoria=hub"],
])(
  "preserva opções compatíveis com %s ao adicionar um tipo",
  (query, initial) => {
    const link = facetLink(query, from(initial), "tipo", "peripheral");
    const url = new URL(link.href, "https://example.org");
    expect(url.searchParams.get("q")).toBe(query);
    expect(from(url.search)).toEqual(from(initial + "&tipo=peripheral"));
    expect(url.hash).toBe("");
  },
);

it("troca o tipo reconhecido na consulta sem perder o teto nem exibir especificações alheias", async () => {
  const link = facetLink(
    "mouse até 300",
    from("peso=58+g"),
    "tipo",
    "accessory",
  );
  const url = new URL(link.href, "https://example.org");
  expect(url.searchParams.get("q")).toBe("até 300");
  expect(url.hash).toBe("#criterios-atualizados");
  const result = await peripheralSearch("até 300", undefined, from(url.search));
  expect(result.items.map((item) => item.id)).toEqual(["arc-hub"]);
  expect(result.counts.peso).toEqual({});
  expect(result.counts.layout).toEqual({});
});

it("filtra somente os novos atributos com evidência da categoria", async () => {
  const data = createPeripheralCatalog();
  const source = { kind: "manual", reference: "Manual do modelo" } as const;
  for (const model of data.models) {
    if (!("kind" in model)) continue;
    if (model.id === "axis-k75")
      model.technical = {
        technology: { value: "Hall", source },
        pollingRate: { value: 4000, unit: "Hz", source },
      };
    if (model.id === "vector-m2")
      model.technical = {
        sensor: { value: "Óptico", source },
        shape: { value: "Simétrico", source },
        length: { value: 120, unit: "mm", source },
        width: { value: 61, unit: "mm", source },
        height: { value: 35, unit: "mm", source },
        battery: { value: 60, unit: "h", source },
      };
    if (model.id === "echo-h7")
      model.technical = { drivers: { value: "Dinâmicos", source } };
    if (model.id === "horizon-27q")
      model.technical = {
        ports: { value: "HDMI", source },
        adjustments: { value: "Altura", source },
      };
  }
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  for (const [query, id] of [
    ["tecnologia=Hall&taxa-consulta=4000+Hz", "axis-k75"],
    [
      "sensor=Óptico&formato-mouse=Simétrico&comprimento=120+mm&largura=61+mm&altura=35+mm&bateria=60+h",
      "vector-m2",
    ],
    ["transdutores=Dinâmicos", "echo-h7"],
    ["conexoes=HDMI&ajustes=Altura", "horizon-27q"],
  ] as const) {
    const result = await read("", undefined, from(query));
    expect(result.items.map((item) => item.id)).toEqual([id]);
  }
});

it("limpa filtros incompatíveis ao trocar entre categorias de periféricos preservando critérios comuns", async () => {
  const mouseToHeadset = facetLink(
    "",
    from(
      "categoria=mouse&categoria=headset&peso=265+g&conexao=Sem+fio+2%2C4+GHz&taxa-consulta=4000+Hz&marca=Echo&loja=pulso&precoMin=100&precoMax=600&estoque=1&ordem=menor-preco",
    ),
    "categoria",
    "mouse",
  );
  expect(mouseToHeadset.href).toContain("#criterios-atualizados");
  const headsetUrl = new URL(mouseToHeadset.href, "https://example.org");
  expect(headsetUrl.searchParams.get("taxa-consulta")).toBeNull();
  expect(headsetUrl.searchParams.get("peso")).toBe("265 g");
  expect(headsetUrl.searchParams.get("conexao")).toBe("Sem fio 2,4 GHz");
  expect(headsetUrl.searchParams.get("marca")).toBe("Echo");
  expect(headsetUrl.searchParams.get("loja")).toBe("pulso");
  expect(headsetUrl.searchParams.get("precoMin")).toBe("100");
  expect(headsetUrl.searchParams.get("precoMax")).toBe("600");
  expect(headsetUrl.searchParams.get("estoque")).toBe("1");
  expect(headsetUrl.searchParams.get("ordem")).toBe("menor-preco");
  const headsetResult = await peripheralSearch(
    "",
    undefined,
    from(headsetUrl.search.slice(1)),
  );
  expect(headsetResult.items.map((item) => item.id)).toEqual(["echo-h7"]);

  const mouseToKeyboard = facetLink(
    "",
    from(
      "categoria=mouse&categoria=keyboard&peso=58+g&taxa-consulta=4000+Hz&conexao=Sem+fio+2%2C4+GHz&layout=ANSI",
    ),
    "categoria",
    "mouse",
  );
  expect(mouseToKeyboard.href).toContain("#criterios-atualizados");
  const keyboardUrl = new URL(mouseToKeyboard.href, "https://example.org");
  expect(keyboardUrl.searchParams.get("peso")).toBeNull();
  expect(keyboardUrl.searchParams.get("taxa-consulta")).toBe("4000 Hz");
  expect(keyboardUrl.searchParams.get("conexao")).toBe("Sem fio 2,4 GHz");
  expect(keyboardUrl.searchParams.get("layout")).toBe("ANSI");

  const keyboardToMonitor = facetLink(
    "",
    from(
      "categoria=keyboard&categoria=monitor&layout=ABNT2&switch=Magn%C3%A9tico&tamanho=75%25&conexao=Com+fio+USB-C&rapid-trigger=Presente&marca=Horizon&loja=pulso&precoMax=2000&ofertas=1&ordem=maior-preco&beneficio=cupom",
    ),
    "categoria",
    "keyboard",
  );
  expect(keyboardToMonitor.href).toContain("#criterios-atualizados");
  const monitorUrl = new URL(keyboardToMonitor.href, "https://example.org");
  for (const dropped of [
    "layout",
    "switch",
    "tamanho",
    "conexao",
    "rapid-trigger",
  ])
    expect(monitorUrl.searchParams.get(dropped)).toBeNull();
  expect(monitorUrl.searchParams.get("categoria")).toBe("monitor");
  expect(monitorUrl.searchParams.get("marca")).toBe("Horizon");
  expect(monitorUrl.searchParams.get("loja")).toBe("pulso");
  expect(monitorUrl.searchParams.get("precoMax")).toBe("2000");
  expect(monitorUrl.searchParams.get("ofertas")).toBe("1");
  expect(monitorUrl.searchParams.get("ordem")).toBe("maior-preco");
  expect(monitorUrl.searchParams.get("beneficio")).toBe("cupom");

  const headsetToMonitor = facetLink(
    "",
    from(
      "categoria=headset&categoria=monitor&peso=265+g&conexao=Sem+fio+2%2C4+GHz&microfone=Destac%C3%A1vel&bateria=40+h&diagonal=27+polegadas&marca=Horizon",
    ),
    "categoria",
    "headset",
  );
  expect(headsetToMonitor.href).toContain("#criterios-atualizados");
  const fromHeadsetUrl = new URL(headsetToMonitor.href, "https://example.org");
  for (const dropped of ["peso", "conexao", "microfone", "bateria"])
    expect(fromHeadsetUrl.searchParams.get(dropped)).toBeNull();
  expect(fromHeadsetUrl.searchParams.get("diagonal")).toBe("27 polegadas");
  expect(fromHeadsetUrl.searchParams.get("marca")).toBe("Horizon");
  const monitorResult = await peripheralSearch(
    "",
    undefined,
    from(fromHeadsetUrl.search.slice(1)),
  );
  expect(monitorResult.items.map((item) => item.id)).toEqual(["horizon-27q"]);

  const textCategoryCleanup = facetLink(
    "mouse até 2000",
    from(
      "categoria=monitor&taxa-consulta=4000+Hz&conexao=Sem+fio+2%2C4+GHz&marca=Horizon",
    ),
    "categoria",
    "mouse",
  );
  expect(textCategoryCleanup.href).toContain("#criterios-atualizados");
  const cleanedTextUrl = new URL(
    textCategoryCleanup.href,
    "https://example.org",
  );
  expect(cleanedTextUrl.searchParams.get("q")).toBe("até 2000");
  expect(cleanedTextUrl.searchParams.get("categoria")).toBe("monitor");
  expect(cleanedTextUrl.searchParams.get("marca")).toBe("Horizon");
  expect(cleanedTextUrl.searchParams.get("taxa-consulta")).toBeNull();
  expect(cleanedTextUrl.searchParams.get("conexao")).toBeNull();
});
