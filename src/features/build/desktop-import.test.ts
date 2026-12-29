import { expect, it, vi } from "vitest";

import { catalogClock } from "@/mocks/catalog";
import { exactItems } from "@/mocks/desktop-revision";
import { developmentCatalog } from "@/server/catalog/development-source";
import { readWorkbenchCompatibility } from "./actions";
import { compareDesktopParts, reviewDesktopImport } from "./desktop-import";
import { openBuildStore } from "./local-store";
import { readBuildPrices } from "./pricing";
import { importRecommendation } from "./recommendation-import";
import type { Build } from "./schemas";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

const prices = developmentCatalog({ journey: "build" });
const services = { prices, diagnose: readWorkbenchCompatibility };
const reference = {
  offerId: "oferta-atlas-g",
  origin: { kind: "desktop", id: "atlas-g", revision: 1 },
  profile: { game: "cs2", resolution: "1080p", priority: "fluidez" },
  budgetCents: 475_000,
} as const;
const desktop = {
  name: "Atlas G",
  priceCents: 475_000,
  items: exactItems.map(({ modelId, quantity }) => ({
    modelId,
    quantity,
    included: [],
    unitsPerKit: modelId === "flux-d32" ? 2 : undefined,
  })),
};
const empty: Build = { formatVersion: 1, editRevision: 0, items: [] };

it("prévia da composição exata exige confirmação e admite peças sem oferta", async () => {
  const result = await reviewDesktopImport(services, reference, empty, desktop);
  expect(result).toMatchObject({
    command: {
      type: "import",
      confirm: true,
      origin: reference.origin,
      budgetCents: reference.budgetCents,
    },
    impact: {
      desktop: {
        name: "Atlas G",
        revision: 1,
        priceCents: 475_000,
      },
      pc: { status: "subtotal", knownCents: 445_901, pending: 2 },
    },
  });
  expect(result?.impact.differenceCents).toBeUndefined();
  expect(result?.impact.desktop?.items).toHaveLength(8);
  expect(result?.impact.desktop?.items).toContainEqual(
    expect.objectContaining({
      unitsPerKit: 2,
      quantity: 1,
      priceCents: undefined,
    }),
  );
  expect(JSON.stringify(result?.command)).not.toMatch(
    /priceCents|knownCents|https|unitsPerKit/,
  );
});

it.each(["concurrent", "failed", "changed"] as const)(
  "não aplica prévia de PC em caso de %s",
  async (scenario) => {
    let raw: string | null = null;
    const disk = {
      getItem: () => raw,
      setItem: vi.fn(() => {
        throw new Error("Sem espaço");
      }),
    };
    const store = openBuildStore(
      (build, prior) => readBuildPrices(prices, build, prior),
      () => disk,
    );
    const snapshot = { ...desktop };
    const preview = await importRecommendation(
      store,
      { clock: catalogClock, modelFor: () => undefined },
      (base) => reviewDesktopImport(services, reference, base, snapshot),
    );
    if (preview.status !== "confirmation") throw new Error(preview.status);
    if (scenario === "concurrent")
      raw = JSON.stringify({
        ...empty,
        editRevision: 1,
        updatedAt: catalogClock().toISOString(),
        budgetCents: 450000,
      });
    if (scenario === "changed") snapshot.priceCents += 1;
    const result = await preview.decide("confirm");
    expect(result.status).toBe(scenario === "changed" ? "stale" : "conflict");
    expect(disk.setItem).toHaveBeenCalledTimes(scenario === "failed" ? 1 : 0);
    expect(store.getSnapshot().build.items).toEqual([]);
    store.close();
  },
);

it("a ficha preserva as preferências da montagem e permite ausência de perfil e teto", async () => {
  const selection = { origin: reference.origin, offerId: reference.offerId };
  for (const base of [
    empty,
    { ...empty, profile: reference.profile, budgetCents: 320000 },
  ]) {
    const result = await reviewDesktopImport(
      services,
      selection,
      base,
      desktop,
    );
    expect(result?.command).toMatchObject({
      type: "import",
      confirm: true,
      origin: selection.origin,
    });
    expect(result?.command.profile).toEqual(base.profile);
    expect(result?.command.budgetCents).toBe(base.budgetCents);
  }
});

it("compara a oferta do vendedor com peças novas, sem importar ou somar o PC", async () => {
  const preview = await compareDesktopParts(prices, reference.origin, {
    ...desktop,
    priceCents: 449000,
  });
  expect(preview?.desktop.priceCents).toBe(449000);
  expect(preview?.desktop.items).toHaveLength(8);
  expect(preview?.pc).toMatchObject({
    status: "subtotal",
    knownCents: 445901,
    pending: 2,
  });
  expect(preview).not.toHaveProperty("command");
});
