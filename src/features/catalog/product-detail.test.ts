import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { createStorageVariantCatalog } from "@/mocks/storage-variants";
import { createProductDetailQuery } from "./product-detail";

const target = { modelId: "storage-2" };
const change = { ...target, originModelId: "storage" };

function slice() {
  return { ...createStorageVariantCatalog(), ...target, images: [] };
}

it("rejeita IDs e parâmetros inválidos antes de consultar a fonte", async () => {
  const load = vi.fn();
  const query = createProductDetailQuery({ load, clock: catalogClock });
  for (const input of [
    null,
    {},
    { modelId: " " },
    { ...target, originModelId: 1 },
    { ...target, url: "externo" },
    { ...target, kind: "search" },
  ])
    expect(await query(input)).toEqual({ status: "invalid-input" });
  expect(load).not.toHaveBeenCalled();
});

it("separa troca de variante da leitura direta após a retirada da origem", async () => {
  const data = slice();
  const origin = data.models.find((m) => m.id === "storage");
  if (!origin) throw new Error("SSD ausente");
  const load = vi.fn(async () => data);
  const query = createProductDetailQuery({ load, clock: catalogClock });
  expect(await query(change)).toMatchObject({
    status: "available",
    model: { id: "storage-2", capacityGb: 2000 },
    offers: [{ offer: { id: "nova-2" } }],
  });
  expect(load).toHaveBeenCalledWith({ kind: "detail", ...change });
  origin.status = "archived";
  expect(await query(change)).toEqual({ status: "not-found" });
  expect(await query(target)).toMatchObject({
    status: "available",
    variants: [{ id: "storage-2" }],
  });
  expect(load).toHaveBeenLastCalledWith({ kind: "detail", ...target });
});

it("oculta modelos não publicados e ofertas vencidas sem apagar a ficha", async () => {
  const data = slice();
  const model = data.models.find((m) => m.id === target.modelId);
  if (!model) throw new Error("SSD ausente");
  model.hardwareRevision = "R2";
  function clock() {
    return new Date(catalogClock().getTime() + 86_400_000);
  }
  const query = createProductDetailQuery({ load: async () => data, clock });
  expect(await query(target)).toMatchObject({
    status: "no-price",
    model: { hardwareRevision: "R2" },
    offers: [],
  });
  model.status = "draft";
  expect(await query(target)).toEqual({ status: "not-found" });
});

it("separa falha de leitura de respostas inválidas ou de outro modelo", async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(new Error("interno"))
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...slice(), modelId: "storage" })
    .mockResolvedValueOnce({
      ...slice(),
      images: [{ src: "https://loja.example" }],
    });
  const query = createProductDetailQuery({ load, clock: catalogClock });
  expect(await query(target)).toEqual({ status: "unavailable" });
  for (let i = 0; i < 3; i++)
    expect(await query(target)).toEqual({ status: "invalid-response" });
});

it("ignora quantidade divergente e não serializa a auditoria da oferta", async () => {
  const data = slice();
  const listing = data.offers.find((row) => row.modelId === target.modelId);
  if (!listing) throw new Error("Oferta ausente");
  listing.confirmedBy = "interno";
  listing.observationId = "interno";
  listing.origin = "interno";
  data.offers.push({ ...listing, id: "duas", quantity: 2, pixCents: 1 });
  const query = createProductDetailQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const result = await query(target);
  expect(result).toMatchObject({
    status: "available",
    offers: [{ offer: { id: listing.id } }],
  });
  expect(JSON.stringify(result)).not.toMatch(/interno|https?:/);
});

it("aceita a galeria local autorizada da variante e rejeita a foto da origem", async () => {
  const photo = {
    kind: "photo",
    modelId: target.modelId,
    src: "/imagens/produtos/ssd-frente.webp",
    source: "Fabricante simulado",
    rights: "authorized",
  };
  const images = [photo, { ...photo, src: "/imagens/produtos/ssd-verso.webp" }];
  const query = createProductDetailQuery({
    load: async () => ({ ...slice(), images }),
    clock: catalogClock,
  });
  expect(await query(change)).toMatchObject({ status: "available", images });
  photo.modelId = change.originModelId;
  expect(await query(change)).toEqual({ status: "invalid-response" });
  photo.modelId = target.modelId;
  photo.rights = "unknown";
  expect(await query(target)).toEqual({ status: "invalid-response" });
  photo.rights = "authorized";
  photo.src = "/imagens/produtos/../privado.webp";
  expect(await query(target)).toEqual({ status: "invalid-response" });
});
