import { expect, it } from "vitest";
import { productCatalogSchema } from "@/features/catalog/products";
import { createPeripheralCatalog } from "./peripheral-catalog";
import { createProductCatalog } from "./products";

it("cobre valores distintos, ausentes e desconhecidos nas quatro categorias de periféricos", () => {
  const catalog = productCatalogSchema.parse(createPeripheralCatalog());
  const peripherals = catalog.models.flatMap((model) =>
    "kind" in model && model.kind === "peripheral" ? [model] : [],
  );

  for (const category of ["mouse", "headset", "monitor", "keyboard"] as const) {
    const items = peripherals.filter((model) => model.category === category);
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(
      items.some((item) =>
        Object.values(item.technical ?? {}).some(
          (fact) => fact && "state" in fact && fact.state === "unknown",
        ),
      ),
    ).toBe(true);
  }

  const byId = new Map(peripherals.map((item) => [item.id, item]));
  expect(byId.get("vector-m2")?.technical).toMatchObject({
    weight: { value: 58, unit: "g" },
    connection: { value: "Sem fio 2,4 GHz" },
    pollingRate: { value: 4000, unit: "Hz" },
  });
  expect(byId.get("vector-m2-wired")?.technical).toMatchObject({
    weight: { value: 74, unit: "g" },
    connection: { value: "Com fio USB" },
    pollingRate: { value: 1000, unit: "Hz" },
  });
  expect(byId.get("echo-h7")?.technical).toMatchObject({
    connection: { value: "Sem fio 2,4 GHz" },
    weight: { value: 265, unit: "g" },
    microphone: { value: "Destacável" },
    battery: { value: 40, unit: "h" },
  });
  expect(byId.get("echo-h7-wired")?.technical).toMatchObject({
    connection: { value: "Com fio P2 3,5 mm" },
    weight: { value: 240, unit: "g" },
    microphone: { state: "absent", source: { kind: "manufacturer" } },
    battery: { state: "absent", source: { kind: "manufacturer" } },
  });
  expect(byId.get("horizon-27q")?.technical).toMatchObject({
    diagonal: { value: 27, unit: "polegadas" },
    resolution: { value: "2560x1440" },
    panel: { value: "IPS" },
    refreshRate: { value: 180, unit: "Hz" },
    sync: { value: "FreeSync Premium" },
  });
  expect(byId.get("horizon-24f")?.technical).toMatchObject({
    diagonal: { value: 24.5, unit: "polegadas" },
    resolution: { value: "1920x1080" },
    panel: { value: "VA" },
    refreshRate: { value: 240, unit: "Hz" },
    sync: { value: "G-Sync Compatible" },
  });
  expect(byId.get("axis-k75")?.technical).toMatchObject({
    layout: { value: "ABNT2" },
    switchType: { value: "Magnético" },
    size: { value: "75%" },
    connection: { value: "Com fio USB-C" },
    rapidTrigger: { state: "present", source: { kind: "manufacturer" } },
  });
  expect(byId.get("axis-k75-tkl")?.technical).toMatchObject({
    layout: { value: "ANSI" },
    switchType: { value: "Tátil" },
    size: { value: "TKL" },
    connection: { value: "Sem fio 2,4 GHz" },
    rapidTrigger: { state: "absent", source: { kind: "manufacturer" } },
  });
});

it("mantém a fixture base createProductCatalog inalterada e independente", () => {
  const base = createProductCatalog();
  const extended = createPeripheralCatalog();
  expect(base.models.some((model) => model.id === "echo-h7")).toBe(false);
  expect(extended.models.some((model) => model.id === "echo-h7")).toBe(true);
  const baseKeyboard = base.models.find((model) => model.id === "axis-k75");
  expect(
    baseKeyboard && "technical" in baseKeyboard
      ? baseKeyboard.technical
      : undefined,
  ).toBeUndefined();
});
