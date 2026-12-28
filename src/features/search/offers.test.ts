import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog";
import { graphicsEvidence } from "@/mocks/offer-evidence";
import { createProductCatalog, createSearchCatalog } from "@/mocks/products";
import { createOfferCheck } from "./offers";

it("reconfere o vendedor escolhido e impede saída com preço antigo ou vencido", async () => {
  const data = createProductCatalog();
  const load = vi.fn(async () => data);
  const check = createOfferCheck({ load, clock: catalogClock });
  const request = { modelId: "gpu-4060" };
  await expect(
    check({ ...request, url: "https://example.com" }),
  ).resolves.toEqual({ status: "unavailable", offers: [] });
  expect(await check({ ...request, offerId: "incompleta" })).toEqual({
    status: "unavailable",
    offers: [],
  });
  expect(load).not.toHaveBeenCalled();
  const list = await check(request);
  expect(list.offers.map((row) => row.offer.pixCents)).toEqual([
    184_900, 189_900,
  ]);
  expect(JSON.stringify(list)).not.toContain("https:");
  const second = list.offers[1]!;
  const selection = {
    ...request,
    offerId: second.offer.id,
    selection: second.selection,
  };
  expect((await check(selection)).status).toBe("confirmed");
  const offer = data.offers.find((o) => o.id === second.offer.id)!;
  offer.affiliate = !offer.affiliate;
  expect((await check(selection)).status).toBe("changed");
  offer.affiliate = !offer.affiliate;
  offer.sellerSuspended = true;
  expect((await check(selection)).status).toBe("unavailable");
  offer.sellerSuspended = false;
  offer.pixCents++;
  expect((await check(selection)).status).toBe("changed");
  offer.sourceExpiresAt = catalogClock().toISOString();
  expect((await check(selection)).status).toBe("unavailable");
  expect((await check({ ...request, stores: ["loja-b"] })).offers).toHaveLength(
    0,
  );
});

it("preserva a reconferência quando o recorte de Busca contém provas comerciais", async () => {
  const data = createProductCatalog();
  const { modelId, evidence } = graphicsEvidence(data.offers);
  const check = createOfferCheck({
    load: async () => ({ ...data, evidence }),
    clock: catalogClock,
  });
  expect(await check({ modelId })).toMatchObject({
    status: "available",
    offers: [
      { offer: { pixCents: 184_900 } },
      { offer: { pixCents: 189_900 } },
    ],
  });
});

it("não libera a compra avulsa do PC nem oferece outra revisão", async () => {
  const data = createSearchCatalog();
  const check = createOfferCheck({
    load: async () => data,
    clock: catalogClock,
  });
  const modelId = "atlas-g";
  const { offers } = await check({ modelId });
  const row = offers[0];
  if (!row) throw new Error("Oferta ausente");
  expect(
    (await check({ modelId, offerId: row.offer.id, selection: row.selection }))
      .status,
  ).toBe("unavailable");
  data.desktops.length = 0;
  expect((await check({ modelId })).offers).toEqual([]);
});
