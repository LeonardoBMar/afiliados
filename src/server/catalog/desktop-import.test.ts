import "server-only";
import { expect, it, vi } from "vitest";
import { loadDesktopImport, guidedDesktopCatalog } from "./development-source";
import { desktopImportSnapshot } from "./desktop-import";
import { catalogClock } from "../../mocks/catalog-clock";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));
const origin = { kind: "desktop", id: "atlas-g", revision: 1 } as const;
it("confere a revisão e a oferta atual sem importar o PC como peça", async () => {
  const original = await loadDesktopImport(origin);
  expect(original).toMatchObject({
    name: "Atlas G",
    priceCents: 475000,
    slug: "atlas-g",
  });
  expect(original?.items).toHaveLength(8);
  expect(original?.items).toContainEqual(
    expect.objectContaining({
      modelId: "flux-d32",
      quantity: 1,
      unitsPerKit: 2,
    }),
  );
  expect(await loadDesktopImport(origin, "comparar-compras")).toMatchObject({
    priceCents: 449000,
  });
  expect(await loadDesktopImport({ ...origin, revision: 2 })).toBeUndefined();
});
it.each(["partial", "variable", "retired", "changed"] as const)(
  "não inventa peças ou revisão em %s",
  async (scenario) => {
    const snapshot = await guidedDesktopCatalog();
    const listing = snapshot.desktops[0];
    if (!listing) throw new Error("PC ausente");
    const revision = structuredClone(listing.revision);
    if (scenario === "retired") Object.assign(revision, { status: "archived" });
    else if (scenario === "changed") revision.composition.items.pop();
    else Object.assign(revision.composition, { kind: scenario });
    expect(
      desktopImportSnapshot(
        { ...snapshot, desktops: [{ ...listing, revision }] },
        origin,
        catalogClock().getTime(),
      ),
    ).toBeUndefined();
  },
);
