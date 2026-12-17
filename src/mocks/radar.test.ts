import { expect, it } from "vitest";
import { createRadarCatalog, radarTime } from "./radar";

it("preserva a ordem de modelos e ofertas do Radar", () => {
  const catalog = createRadarCatalog("full-radar", "initial");
  expect(radarTime).toBe("2026-12-14T14:00:00-03:00");
  expect(catalog.models.map(({ id }) => id)).toEqual([
    "quartz-g8",
    "nova-x4",
    "vector-m2",
    "axis-k75",
    "flux-d16",
  ]);
  expect(catalog.offers[0]).toMatchObject({
    id: "quartz-g8-orbital",
    pixCents: 169990,
    affiliate: true,
  });
});

it("vincula cada referência à mesma loja e preserva a segunda oferta sem comissão", () => {
  const { offers } = createRadarCatalog("full-radar", "initial");
  expect(offers.map((o) => o.id)).toEqual([
    "quartz-g8-orbital",
    "nova-x4-pulso",
    "vector-m2-pulso",
    "axis-k75-orbital",
    "flux-d16-pulso",
    "quartz-g8-pulso",
  ]);
  expect(offers[0]?.reference).toMatchObject({
    storeId: "orbital",
    modelId: "quartz-g8",
    pixCents: 199990,
  });
  expect(offers[2]).toMatchObject({
    affiliate: true,
    reference: { storeId: "pulso", modelId: "vector-m2", pixCents: 29990 },
  });
  expect(offers[5]).toMatchObject({ affiliate: false, pixCents: 179990 });
});

it("aplica código contínuo longo ao primeiro modelo no cenário long-title", () => {
  const catalog = createRadarCatalog("long-title", "initial");
  expect(catalog.models[0]?.name).toBe("RX8900XTREMEOCEDITIONDUALFAN40960");
  expect(catalog.models[1]?.name).toBe("Nova X4 NVMe 1 TB");
});
