import { describe, expect, it } from "vitest";
import { ExpiringMap } from "./expiring-map";

type Entry = { expiresAt: number; busy: boolean };

describe("ExpiringMap", () => {
  it("remove apenas entradas ociosas vencidas ao podar", () => {
    const map = new ExpiringMap<Entry>(
      4,
      (entry) => entry.expiresAt,
      (entry) => !entry.busy,
    );
    map.insert("vencida-ociosa", { expiresAt: 100, busy: false });
    map.insert("vencida-ocupada", { expiresAt: 100, busy: true });
    map.insert("vigente-ociosa", { expiresAt: 101, busy: false });

    map.prune(100);

    expect(map.get("vencida-ociosa")).toBeUndefined();
    expect(map.get("vencida-ocupada")).toEqual({ expiresAt: 100, busy: true });
    expect(map.get("vigente-ociosa")).toEqual({ expiresAt: 101, busy: false });
  });

  it("despeja a entrada ociosa mais antiga na ordem de inserção ao atingir o limite", () => {
    const map = new ExpiringMap<Entry>(
      2,
      (entry) => entry.expiresAt,
      (entry) => !entry.busy,
    );
    expect(map.insert("primeira-ocupada", { expiresAt: 500, busy: true })).toBe(
      true,
    );
    expect(map.insert("segunda-ociosa", { expiresAt: 500, busy: false })).toBe(
      true,
    );
    expect(map.insert("terceira", { expiresAt: 500, busy: false })).toBe(true);

    expect(map.get("primeira-ocupada")).toBeDefined();
    expect(map.get("segunda-ociosa")).toBeUndefined();
    expect(map.get("terceira")).toBeDefined();
  });

  it("recusa nova inserção quando todas as vagas estão ocupadas", () => {
    const map = new ExpiringMap<Entry>(
      2,
      (entry) => entry.expiresAt,
      (entry) => !entry.busy,
    );
    expect(map.insert("a", { expiresAt: 500, busy: true })).toBe(true);
    expect(map.insert("b", { expiresAt: 500, busy: true })).toBe(true);
    expect(map.insert("c", { expiresAt: 500, busy: false })).toBe(false);
    expect(map.get("c")).toBeUndefined();
  });
});
