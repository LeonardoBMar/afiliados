import { expect, it } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { createMultiSellerCatalog } from "@/mocks/desktop-offers";
import { compareDesktopExit, desktopExitSnapshot } from "./desktop-exit";

const now = catalogClock().getTime();
function snapshot(catalog = createMultiSellerCatalog(), time = now) {
  return desktopExitSnapshot(
    catalog,
    catalog.desktops[0],
    "oferta-atlas-g",
    time,
  );
}
it("reconfere a oferta escolhida do conjunto, mesmo sem preço individual para todas as peças", () => {
  const original = snapshot();
  expect(compareDesktopExit(original, snapshot())).toMatchObject({
    status: "confirmed",
  });
  expect(JSON.stringify(original)).not.toContain("https://loja");
});

it("separa alteração comercial de troca técnica mesmo com o mesmo preço", () => {
  const before = snapshot();
  const data = createMultiSellerCatalog();
  const offer = data.offers.find((o) => o.id === "oferta-atlas-g");
  const listing = data.desktops[0];
  if (!offer || !listing) throw new Error("PC ausente");
  offer.pixCents++;
  expect(compareDesktopExit(before, snapshot(data))).toEqual({
    status: "changed",
    reason: "price-increased",
  });
  offer.pixCents--;
  expect(compareDesktopExit(before, snapshot(data))).toMatchObject({
    status: "confirmed",
  });
  const model = data.models.find((m) => m.id === "atlas-g");
  if (!model) throw new Error("PC ausente");
  model.name += " Plus";
  expect(compareDesktopExit(before, snapshot(data))).toEqual({
    status: "changed",
    reason: "variant",
  });
});

it("prioriza a mudança da licença mesmo quando o preço também muda", () => {
  const before = snapshot();
  const data = createMultiSellerCatalog();
  const listing = data.desktops[0];
  const condition = listing?.conditions[0];
  if (!listing || !condition) throw new Error("Ficha ausente");
  Object.assign(condition.operatingSystem, { license: "trial" });
  expect(compareDesktopExit(before, snapshot(data))).toEqual({
    status: "changed",
    reason: "conditions",
  });
  const offer = data.offers.find(({ id }) => id === "oferta-atlas-g");
  if (!offer) throw new Error("Oferta ausente");
  offer.pixCents++;
  expect(compareDesktopExit(before, snapshot(data))).toEqual({
    status: "changed",
    reason: "conditions",
  });
});
it("interrompe a saída por revisão alterada sem variação de preço", () => {
  const before = snapshot();
  const data = createMultiSellerCatalog();
  const listing = data.desktops[0];
  const condition = listing?.conditions[0];
  if (!listing || !condition) throw new Error("Ficha ausente");
  listing.revision.revision++;
  listing.revision.connectivity.revision++;
  condition.revision++;
  expect(compareDesktopExit(before, snapshot(data))).toEqual({
    status: "changed",
    reason: "variant",
  });
});

it.each([
  { inStock: false },
  { destinationBlocked: true },
  { sellerSuspended: true },
  { active: false },
])("interrompe a oferta indisponível %o", (change) => {
  const data = createMultiSellerCatalog();
  const offer = data.offers.find(({ id }) => id === "oferta-atlas-g");
  if (!offer) throw new Error("Oferta ausente");
  Object.assign(offer, change);
  expect(compareDesktopExit(snapshot(), snapshot(data))).toEqual({
    status: "unavailable",
  });
});
it("interrompe no limite de validade da observação", () => {
  const data = createMultiSellerCatalog();
  const offer = data.offers.find(({ id }) => id === "oferta-atlas-g");
  if (!offer) throw new Error("Oferta ausente");
  const expires = Date.parse(offer.checkedAt) + 24 * 60 * 60 * 1000;
  expect(snapshot(data, expires)).toBeUndefined();
});
it("interrompe por alteração de componentes na mesma revisão pelo mesmo preço", () => {
  const data = createMultiSellerCatalog();
  const memory = data.desktops[0]?.revision.composition.items.find(
    (item) => item.modelId === "flux-d32",
  );
  if (!memory) throw new Error("Memória ausente");
  memory.quantity++;
  expect(compareDesktopExit(snapshot(), snapshot(data))).toMatchObject({
    status: "changed",
    reason: "variant",
  });
});
