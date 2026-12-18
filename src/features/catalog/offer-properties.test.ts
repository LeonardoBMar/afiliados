import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { directId, marketplace, offer, partnerId } from "../../mocks/stores";
import { referenceTime } from "../../mocks/catalog-clock";
import { eligibleOffers, indexOffers } from "./availability";
import type { Catalog, Offer } from "./schemas";

const seed = 101;
const now = Date.parse(referenceTime);
const day = 86400000;
const instant = (offset: number) => new Date(now + offset).toISOString();

const stores: Catalog["stores"] = [
  marketplace("loja-a", "Loja A", "Parceiro A"),
  marketplace("loja-b", "Loja B", "Parceiro B"),
];
for (const store of stores) {
  if (store.id === "loja-b")
    for (const seller of store.sellers)
      if (seller.id === partnerId) seller.status = "suspended";
}

// Cada caso declara a elegibilidade antes de considerar o vendedor.
const eligibilityCases = [
  [{ checkedAt: instant(-day + 1) }, true],
  [{ checkedAt: instant(-day) }, false],
  [{ checkedAt: instant(1) }, false],
  [{ sourceExpiresAt: instant(0), promotionEndsAt: instant(1) }, false],
  [{ sourceExpiresAt: instant(1), promotionEndsAt: instant(0) }, false],
  [{ sourceExpiresAt: instant(1), promotionEndsAt: instant(2) }, true],
  [{ checkedAt: instant(0) }, true],
  [{ conditional: true }, false],
  [{ inStock: false }, false],
  [{ active: false }, false],
  [{ destinationBlocked: true }, false],
  [{}, true],
] as const;

type Listing = { row: Offer; eligible: boolean };

function generate(example: number, index: number): Listing {
  const bytes = createHash("sha256")
    .update([seed, example, index].join("/"))
    .digest();
  const store = stores[bytes.readUInt8(0) % 2];
  const condition =
    eligibilityCases[bytes.readUInt8(1) % eligibilityCases.length];
  if (!store || !condition) throw new Error("Cenário ausente.");
  const partner = bytes.readUInt8(2) % 2 === 1;
  const row: Offer = {
    ...offer(
      "memory",
      1 + (bytes.readUInt8(3) % 2),
      55000 + (bytes.readUInt8(4) % 3),
    ),
    id: "listing-" + index,
    storeId: store.id,
    sellerId: partner ? partnerId : directId,
    fulfilledBy: bytes.readUInt8(5) % 2 ? "platform" : "seller",
    affiliate: bytes.readUInt8(6) % 2 === 1,
    url: `https://${store.id}.example.invalid/${index}`,
    ...condition[0],
  };
  return { row, eligible: condition[1] && !(partner && store.id === "loja-b") };
}

// A precedência é verificada por confronto entre pares, sem usar o comparador do catálogo.
function beats(a: Offer, b: Offer) {
  if (a.pixCents !== b.pixCents) return a.pixCents < b.pixCents;
  const left = Date.parse(a.checkedAt);
  const right = Date.parse(b.checkedAt);
  if (left !== right) return left > right;
  return a.id < b.id;
}

function winners(rows: Offer[], same: (a: Offer, b: Offer) => boolean) {
  return rows.filter(
    (row) => !rows.some((other) => same(other, row) && beats(other, row)),
  );
}

function checkSelection(
  data: Pick<Catalog, "stores" | "offers">,
  expected: Offer[],
) {
  const select = indexOffers(data, now);
  for (const quantity of [1, 2]) {
    const candidates = expected.filter((o) => o.quantity === quantity);
    const byStore = winners(candidates, (a, b) => a.storeId === b.storeId);
    const best = winners(
      candidates,
      (a, b) =>
        a.storeId === b.storeId &&
        a.sellerId === b.sellerId &&
        a.fulfilledBy === b.fulfilledBy,
    );
    const result = select("memory", quantity);
    expect(result.bestByStore.size).toBe(byStore.length);
    for (const row of byStore)
      expect(result.bestByStore.get(row.storeId)?.id).toBe(row.id);
    expect(result.offers).toHaveLength(best.length);
    for (const row of best) {
      const rank = best.filter((other) => beats(other, row)).length;
      expect(result.offers[rank]?.id).toBe(row.id);
    }
  }
}

function check(listings: Listing[]) {
  const expected = listings.filter((l) => l.eligible).map((l) => l.row);
  const rows = listings.map((l) => l.row);
  const inverted = rows.map((row) => ({ ...row, affiliate: !row.affiliate }));
  for (const offers of [
    rows,
    [...rows].reverse(),
    inverted,
    [...inverted].reverse(),
  ]) {
    const data = { stores, offers };
    checkSelection(data, expected);
    expect(
      eligibleOffers(data, now)
        .map((o) => o.id)
        .sort(),
    ).toEqual(expected.map((o) => o.id).sort());
  }
}

function minimalFailure(rows: Listing[]) {
  // Até seis anúncios. Só em falha examinamos os 64 subconjuntos.
  const subsets = rows.reduce<Listing[][]>(
    (sets, row) => [...sets, ...sets.map((set) => [...set, row])],
    [[]],
  );
  for (const subset of subsets.sort((a, b) => a.length - b.length)) {
    try {
      check(subset);
    } catch {
      return subset;
    }
  }
  throw new Error("Falha não reproduzível.");
}

it(
  "preserva elegibilidade e seleção ao variar ordem e comissão com semente " +
    seed,
  () => {
    for (let example = 0; example < 256; example++) {
      const rows = Array.from({ length: 6 }, (_, index) =>
        generate(example, index),
      );
      try {
        check(rows);
      } catch (cause: unknown) {
        const minimal = minimalFailure(rows);
        throw new Error(JSON.stringify({ seed, example, now, minimal }), {
          cause,
        });
      }
    }
  },
);
