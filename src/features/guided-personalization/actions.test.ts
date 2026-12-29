import { expect, it, vi } from "vitest";
import { loadDesktopImport } from "@/server/catalog/development-source";
import { readImport } from "./actions";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));
vi.mock("@/server/catalog/development-source", { spy: true });

const reference = {
  origin: { kind: "desktop", id: "atlas-g", revision: 1 },
  profile: { game: "cs2", resolution: "1080p", priority: "fluidez" },
  budgetCents: 475_000,
  offerId: "oferta-atlas-g",
};

it("rejeita a montagem inválida antes de consultar o PC montado", async () => {
  vi.mocked(loadDesktopImport).mockClear();
  const current = {
    formatVersion: 1,
    editRevision: 1,
    items: [{ kind: "component", modelId: "cpu/b", mode: "buy", quantity: 1 }],
  };
  await expect(
    readImport("available", reference, current),
  ).resolves.toBeUndefined();
  expect(loadDesktopImport).not.toHaveBeenCalled();
});

it("reconfere o preço da oferta escolhida no cenário da consulta", async () => {
  const current = { formatVersion: 1, editRevision: 0, items: [] };
  const result = await readImport("comparar-compras", reference, current);
  expect(result?.impact.desktop?.priceCents).toBe(449_000);
});

it("não substitui a oferta ausente por outra do mesmo PC", async () => {
  const current = { formatVersion: 1, editRevision: 0, items: [] };
  const missing = { ...reference, offerId: "oferta-atlas-g-orbital" };
  const result = await readImport("available", missing, current);
  expect(result?.impact.desktop).toMatchObject({ name: "Atlas G" });
  expect(result?.impact.desktop?.priceCents).toBeUndefined();
});
