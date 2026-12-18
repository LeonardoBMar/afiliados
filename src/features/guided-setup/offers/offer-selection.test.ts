import { storeIdSchema } from "@/features/catalog/sellers";
import { expect, test } from "vitest";
import {
  cheapestChoices,
  chooseOffer,
  selectedOffer,
  totalOfChoices,
  type GuidedOffer,
  type GuidedPart,
} from "./offer-selection";

function offer(id: string, pixCents: number): GuidedOffer {
  return {
    id,
    pixCents,
    storeId: storeIdSchema.parse(id),
    store: id,
    seller: id,
    directSale: true,
    fulfilledBy: "seller",
    checkedAt: "2026-12-13T14:00:00Z",
    affiliate: false,
  };
}

function part(id: string, offers: GuidedPart["offers"]): GuidedPart {
  return {
    id,
    name: id,
    role: "memory",
    included: [],
    quantity: 2,
    subtotalCents: offers[0].pixCents,
    offers,
  };
}

test("soma o preço do par uma vez e solicita confirmação ao escolher uma oferta mais cara", () => {
  const alternate = offer("cpu-b", 113000);
  const cpu = part("processador", [offer("cpu-a", 102000), alternate]);
  const memory = part("memória", [offer("memória-a", 56000)]);
  const items = [cpu, memory];

  expect(totalOfChoices(items, new Map())).toBe(158000);
  const result = chooseOffer(
    items,
    { choices: new Map(), confirmation: undefined },
    cpu,
    alternate,
  );
  if (!result) throw new Error("O total é seguro.");
  expect(result.confirmation).toBe("pending");
  expect(selectedOffer(cpu, result.choices)).toEqual(alternate);
  expect(totalOfChoices(items, result.choices)).toBe(169000);
});

test("volta ao menor total e preserva uma loja escolhida pelo mesmo menor preço", () => {
  const cpuMinimum = offer("cpu-a", 102000);
  const cpuAlternate = offer("cpu-b", 113000);
  const cpu = part("processador", [cpuMinimum, cpuAlternate]);
  const memoryTie = offer("memória-b", 56000);
  const memory = part("memória", [offer("memória-a", 56000), memoryTie]);
  const items = [cpu, memory];
  const choices = new Map([
    [cpu.id, cpuAlternate],
    [memory.id, memoryTie],
  ]);

  const cheapest = cheapestChoices(items, choices);
  expect(totalOfChoices(items, cheapest)).toBe(158000);
  expect(selectedOffer(cpu, cheapest)).toBe(cpuMinimum);
  expect(selectedOffer(memory, cheapest)).toBe(memoryTie);
  expect(selectedOffer(cpu, choices)).toBe(cpuAlternate);
});

test("preserva a confirmação ao trocar uma loja por outra de mesmo preço", () => {
  const cpuAlternate = offer("cpu-b", 113000);
  const cpu = part("processador", [offer("cpu-a", 102000), cpuAlternate]);
  const memoryTie = offer("memória-b", 56000);
  const memory = part("memória", [offer("memória-a", 56000), memoryTie]);
  const items = [cpu, memory];
  const choices = new Map([[cpu.id, cpuAlternate]]);

  const result = chooseOffer(
    items,
    { choices: choices, confirmation: "confirmed" },
    memory,
    memoryTie,
  );
  if (!result) throw new Error("O total é seguro.");
  expect(result.confirmation).toBe("confirmed");
  expect(selectedOffer(cpu, result.choices)).toBe(cpuAlternate);
  expect(selectedOffer(memory, result.choices)).toBe(memoryTie);
});

test("aceita o maior total seguro e rejeita um centavo acima sem alterar a seleção", () => {
  const atLimit = offer("memória-b", Number.MAX_SAFE_INTEGER - 1);
  const overLimit = offer("memória-c", Number.MAX_SAFE_INTEGER);
  const memory = part("memória", [offer("memória-a", 1), atLimit, overLimit]);
  const cpu = part("processador", [offer("cpu-a", 1)]);
  const items = [cpu, memory];
  const result = chooseOffer(
    items,
    { choices: new Map(), confirmation: undefined },
    memory,
    atLimit,
  );
  if (!result) throw new Error("O total é seguro.");
  expect(totalOfChoices(items, result.choices)).toBe(Number.MAX_SAFE_INTEGER);
  expect(
    chooseOffer(
      items,
      { choices: result.choices, confirmation: "pending" },
      memory,
      overLimit,
    ),
  ).toBeNull();
  expect(selectedOffer(memory, result.choices)).toBe(atLimit);
});
