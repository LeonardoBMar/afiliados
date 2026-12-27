import { expect, it, vi } from "vitest";
import { catalogClock, createCatalog } from "../../mocks/catalog";
import { createRecommendationQuery } from "../recommendations/queries";
import { createShowcaseQuery } from "../showcase/queries";
import { sliceCatalog } from "./slices";

const profile = {
  game: "cs2",
  priority: "fluidez",
  resolution: "1080p",
} as const;
const input = { ...profile, budgetCents: 500000 };

it("pede candidatas pelo perfil sem excluir pelo teto e preserva a revisão e o preço", async () => {
  const catalog = createCatalog();
  const other = catalog.configurations.find(({ id }) => id === "torre-c");
  if (!other) throw new Error("Torre C ausente.");
  other.profiles = other.profiles.filter(
    (p) => p.purpose === "study-work" || p.game !== "cs2",
  );
  const load = vi.fn(async (request: unknown) =>
    sliceCatalog(catalog, request),
  );
  const reference = async () => catalog;
  for (const query of [createRecommendationQuery, createShowcaseQuery]) {
    const result = await query(load, catalogClock)(input);
    expect(load).toHaveBeenLastCalledWith({ kind: "profile", profile });
    expect(result).toEqual(await query(reference, catalogClock)(input));
  }
  const slice = await load({ kind: "profile", profile });
  expect(slice?.configurations.map((c) => c.id)).toEqual([
    "torre-a",
    "torre-b",
  ]);
  expect(slice?.models.some((m) => m.id === "video-c")).toBe(false);
  expect(slice?.offers.some((o) => o.modelId === "video-c")).toBe(false);
  await expect(
    createRecommendationQuery(load, catalogClock)(input),
  ).resolves.toMatchObject({
    configuration: { id: "torre-b", revision: 1, totalCents: 462000 },
  });
});

it("mantém a revisão arquivada da seleção e lê somente a candidata nova para recomendar", () => {
  const catalog = createCatalog("single");
  const old = catalog.configurations[0];
  if (!old) throw new Error("Revisão ausente.");
  old.status = "archived";
  const oldDrive = catalog.models.find((m) => m.id === "storage");
  if (oldDrive?.role !== "storage") throw new Error("SSD ausente.");
  oldDrive.status = "archived";
  catalog.models.push({ ...oldDrive, id: "replacement", status: "published" });
  const current = structuredClone(old);
  current.status = "published";
  current.revision = 2;
  current.items = current.items.map((item) =>
    item.modelId === "storage" ? { ...item, modelId: "replacement" } : item,
  );
  catalog.configurations.push(current);
  const result = sliceCatalog(catalog, {
    kind: "selection",
    profile,
    id: old.id,
    revision: 1,
    modelIds: ["memory"],
  });
  expect(result.configurations.map((c) => c.revision)).toEqual([1, 2]);
  const historical = result.configurations.find((c) => c.revision === 1);
  expect(historical?.items).toContainEqual({ modelId: "storage", quantity: 1 });
  expect(result.models.find((m) => m.id === "storage")).toMatchObject({
    status: "archived",
    familyId: "series-storage",
    capacityGb: 1000,
  });
  const page = sliceCatalog(catalog, { kind: "profile", profile });
  expect(page.configurations.map((c) => c.revision)).toEqual([2]);
  expect(page.models.some((m) => m.id === "storage")).toBe(false);
});

it("rejeita a resposta parcial sem a loja da oferta antes de montar a vitrine", async () => {
  const response = sliceCatalog(createCatalog(), { kind: "profile", profile });
  response.stores = [];
  await expect(
    createShowcaseQuery(async () => response, catalogClock)(input),
  ).rejects.toThrow("Loja ou modelo inexistente");
});

it("mantém a observação até o vencimento antecipado sem renovar o prazo ao recortar", async () => {
  const catalog = createCatalog("single");
  const memory = catalog.offers.find((o) => o.modelId === "memory");
  if (!memory) throw new Error("Memória ausente.");
  memory.sourceExpiresAt = "2026-12-13T15:00:00Z";
  const deadline = Date.parse(memory.sourceExpiresAt);
  for (const time of [deadline - 1, deadline]) {
    const clock = () => new Date(time);
    const query = createRecommendationQuery(
      async (request) => sliceCatalog(catalog, request),
      clock,
    );
    const result = await query(input);
    expect(result).toEqual(
      await createRecommendationQuery(async () => catalog, clock)(input),
    );
    if (time === deadline)
      expect(result).toEqual({
        status: "unavailable",
        reason: "no-complete-offers",
      });
    else
      expect(result).toMatchObject({
        configuration: {
          revision: 1,
          totalCents: 442000,
          items: expect.arrayContaining([
            expect.objectContaining({
              offers: [
                expect.objectContaining({
                  id: "oferta-memory",
                  checkedAt: "2026-12-13T14:00:00Z",
                  pixCents: 56000,
                }),
              ],
            }),
          ]),
        },
      });
  }
});
