import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  extractPriceCeiling,
  priceCeilingCriterionSchema,
  queryPriceCeilingResultSchema,
  removePriceCeilingCriterion,
} from "./query-criteria";

describe("extractPriceCeiling", () => {
  it("reconhece teto explícito sem símbolo de moeda e preserva o restante", () => {
    const result = extractPriceCeiling("mouse até 300");

    expect(result).toEqual({
      originalQuery: "mouse até 300",
      remainingQuery: "mouse",
      priceCeiling: {
        maxPriceCents: 30_000,
        matchedText: "até 300",
        start: 6,
        end: 13,
      },
    });
    expect(
      result.originalQuery.slice(
        result.priceCeiling!.start,
        result.priceCeiling!.end,
      ),
    ).toBe("até 300");
    expect(
      removePriceCeilingCriterion(result.originalQuery, result.priceCeiling),
    ).toBe("mouse");
  });

  it("reconhece teto com R$, separador de milhar e centavos em reais", () => {
    const result = extractPriceCeiling("RTX 4060 até R$ 2.500,90");

    expect(result).toEqual({
      originalQuery: "RTX 4060 até R$ 2.500,90",
      remainingQuery: "RTX 4060",
      priceCeiling: {
        maxPriceCents: 250_090,
        matchedText: "até R$ 2.500,90",
        start: 9,
        end: 24,
      },
    });
    expect(
      result.originalQuery.slice(
        result.priceCeiling!.start,
        result.priceCeiling!.end,
      ),
    ).toBe("até R$ 2.500,90");
    expect(
      removePriceCeilingCriterion(result.originalQuery, result.priceCeiling),
    ).toBe("RTX 4060");
  });

  it.each(["RTX 4060", "SSD 1 TB", "ram ddr5 32gb", "", "   "])(
    "preserva integralmente a consulta sem teto explícito (%j)",
    (query) => {
      expect(extractPriceCeiling(query)).toEqual({
        originalQuery: query,
        remainingQuery: query,
        priceCeiling: null,
      });
    },
  );

  it.each([
    ["MOUSE ATÉ 300", 30_000, "ATÉ 300", "MOUSE"],
    ["mouse ate 300", 30_000, "ate 300", "mouse"],
    ["mouse ate\u0301 300", 30_000, "ate\u0301 300", "mouse"],
    ["RTX 4060 ATÉ r$ 2.500,90", 250_090, "ATÉ r$ 2.500,90", "RTX 4060"],
    ["RTX 4060 até r$2.500,90", 250_090, "até r$2.500,90", "RTX 4060"],
    ["RTX 4060 até R$2500,90", 250_090, "até R$2500,90", "RTX 4060"],
    [
      "  RTX 4060\taté\u00a0R$\u00a02.500,90  ",
      250_090,
      "até\u00a0R$\u00a02.500,90",
      "RTX 4060",
    ],
    ["mouse até 300 reais", 30_000, "até 300 reais", "mouse"],
    ["mouse até R$ 300 reais", 30_000, "até R$ 300 reais", "mouse"],
    ["cabo até 1 real", 100, "até 1 real", "cabo"],
    ["mouse por até R$ 300", 30_000, "por até R$ 300", "mouse"],
    ["placa de vídeo de até 2500", 250_000, "de até 2500", "placa de vídeo"],
    ["mouse no máximo 300", 30_000, "no máximo 300", "mouse"],
    ["mouse no maximo R$ 300,50", 30_050, "no maximo R$ 300,50", "mouse"],
    ["mouse por no máximo R$ 300", 30_000, "por no máximo R$ 300", "mouse"],
    ["mouse preço máximo 300", 30_000, "preço máximo 300", "mouse"],
    ["mouse preço máximo de R$ 300", 30_000, "preço máximo de R$ 300", "mouse"],
    ["mouse máximo R$ 300", 30_000, "máximo R$ 300", "mouse"],
    ["mouse máx. R$ 300", 30_000, "máx. R$ 300", "mouse"],
    ["mouse máximo 300 reais", 30_000, "máximo 300 reais", "mouse"],
  ])(
    "aceita variações de caixa, espaços e forma do teto em %j",
    (query, maxPriceCents, matchedText, remainingQuery) => {
      const result = extractPriceCeiling(query);

      expect(result.originalQuery).toBe(query);
      expect(result.remainingQuery).toBe(remainingQuery);
      expect(result.priceCeiling).not.toBeNull();
      expect(result.priceCeiling?.maxPriceCents).toBe(maxPriceCents);
      expect(result.priceCeiling?.matchedText).toBe(matchedText);
      expect(
        result.originalQuery.slice(
          result.priceCeiling!.start,
          result.priceCeiling!.end,
        ),
      ).toBe(matchedText);
      expect(
        removePriceCeilingCriterion(result.originalQuery, result.priceCeiling),
      ).toBe(remainingQuery);
    },
  );

  it.each([
    ["até R$ 300 mouse sem fio", 30_000, "até R$ 300", "mouse sem fio"],
    ["mouse até 300 sem fio", 30_000, "até 300", "mouse sem fio"],
    ["mouse até 300 realtek", 30_000, "até 300", "mouse realtek"],
    ["até R$ 300", 30_000, "até R$ 300", ""],
    [
      "  RTX   4060  Ti   até   R$ 2.500,90  ",
      250_090,
      "até   R$ 2.500,90",
      "RTX   4060  Ti",
    ],
    [
      "mouse   gamer até 300   sem   fio",
      30_000,
      "até 300",
      "mouse   gamer sem   fio",
    ],
  ])(
    "remove o critério em qualquer posição sem apagar nem normalizar o resto (%j)",
    (query, maxPriceCents, matchedText, remainingQuery) => {
      const result = extractPriceCeiling(query);

      expect(result.originalQuery).toBe(query);
      expect(result.remainingQuery).toBe(remainingQuery);
      expect(result.priceCeiling?.maxPriceCents).toBe(maxPriceCents);
      expect(result.priceCeiling?.matchedText).toBe(matchedText);
      expect(
        result.originalQuery.slice(
          result.priceCeiling!.start,
          result.priceCeiling!.end,
        ),
      ).toBe(matchedText);
    },
  );

  it.each([
    ["mouse até 0,01", 1, "até 0,01", "mouse"],
    ["mouse até 300,5", 30_050, "até 300,5", "mouse"],
    ["mouse até 4.419,99", 441_999, "até 4.419,99", "mouse"],
    ["mouse até 000300", 30_000, "até 000300", "mouse"],
    [
      "pc até R$ 90.071.992.547.409,91",
      Number.MAX_SAFE_INTEGER,
      "até R$ 90.071.992.547.409,91",
      "pc",
    ],
    [
      "pc até 90071992547409,91",
      Number.MAX_SAFE_INTEGER,
      "até 90071992547409,91",
      "pc",
    ],
    ["SSD de 1 TB até 500", 50_000, "até 500", "SSD de 1 TB"],
    [
      "RTX 4060 de 8 GB até R$ 2.500",
      250_000,
      "até R$ 2.500",
      "RTX 4060 de 8 GB",
    ],
    ["fonte de 650w até 400", 40_000, "até 400", "fonte de 650w"],
    ["mouse até 300 de 16000 dpi", 30_000, "até 300", "mouse de 16000 dpi"],
  ])(
    "mantém precisão exata, limite seguro e especificações separadas em %j",
    (query, maxPriceCents, matchedText, remainingQuery) => {
      const result = extractPriceCeiling(query);

      expect(result.originalQuery).toBe(query);
      expect(result.remainingQuery).toBe(remainingQuery);
      expect(result.priceCeiling?.maxPriceCents).toBe(maxPriceCents);
      expect(result.priceCeiling?.matchedText).toBe(matchedText);
      expect(
        result.originalQuery.slice(
          result.priceCeiling!.start,
          result.priceCeiling!.end,
        ),
      ).toBe(matchedText);
    },
  );

  it.each([
    "até 32 GB",
    "ram até 32gb",
    "ssd até 1 TB",
    "ssd até 1 tera",
    "monitor até 144 Hz",
    "monitor até 27 polegadas",
    "fonte até 650 W",
    "fonte até 650w",
    "mouse até 80 g",
    "mouse até 16000 dpi",
    "gabinete até 350 mm",
    "ssd até 7000 mb/s",
    "ram até 6000 mt/s",
    "cooler até 30 db",
    "gabinete até 6 fans",
    "mouse até 6 botões",
    "gabinete até 3 coolers",
    "placa até 2 conectores",
    "placa-mãe até 4 pentes de RAM",
    "desconto até 30%",
    "pc até 3 mil",
    "pc até R$ 3 mil",
    "pc até 3k",
    "mouse até 300 USD",
    "mouse até US$ 300",
    "mouse até $ 300",
    "mouse até € 300",
    "mouse até 300 euros",
    "mouse até 300 dólares",
    "até R$ 32 GB",
    "mouse até 0",
    "mouse até R$ 0",
    "mouse até 0,00",
    "mouse até -300",
    "mouse até R$ -300",
    "mouse até -R$ 300",
    "mouse até −300",
    "mouse até R$ −300",
    "mouse até +300",
    "mouse até 300,999",
    "mouse até 300.50",
    "mouse até 3.00.000",
    "mouse até 300,",
    "mouse até 300.",
    "mouse até 1e5",
    "pc até R$ 90.071.992.547.409,92",
    "pc até 90071992547409,92",
    "bateria 300",
    "skate 300",
    "MSI B550M Pro Max 300",
    "mouse dpi máximo 300",
    "R$ 2.500,90",
    "mouse 300",
    "mouse até-300",
    "mouse até",
    "mouse até R$",
  ])(
    "não reconhece teto em unidade técnica, outra moeda, valor inválido ou falso positivo (%j)",
    (query) => {
      expect(extractPriceCeiling(query)).toEqual({
        originalQuery: query,
        remainingQuery: query,
        priceCeiling: null,
      });
    },
  );

  it.each([
    "mouse até 300 até 500",
    "mouse até 300 e até 500",
    "mouse até 300 até 300",
    "mouse até R$ 300 no máximo R$ 250",
    "mouse até 300 preço máximo 400",
    "mouse até 300 até -50",
    "mouse até 300 até - 50",
    "mouse até 300 até - R$ 50",
    "mouse até 300 até 0",
    "mouse até 300 até 400,999",
    "mouse até 300 até R$ abc",
    "mouse até R$ 3 mil até R$ 4000",
    "mouse até 300 até 500 USD",
    "mouse até 300 ou 400",
    "mouse até 300 ou R$ 400",
    "mouse até 300 reais ou 400 reais",
    "mouse até 300 a 400",
    "mouse até 300 - 400",
    "mouse até 300 – 400",
    "mouse até 300 / 400",
    "mouse até 300/400",
    "mouse até 300 e 400",
    "mouse até 300 e R$ 400",
    "mouse até 2 500",
    "mouse até R$ 300 R$ 400",
    "mouse de 200 até 300",
    "mouse de R$ 200 até R$ 300",
    "mouse de R$200 até R$300",
    "mouse de 200 reais até 300 reais",
    "mouse R$ 200 até R$ 300",
    "mouse 200 reais até 300 reais",
    "mouse entre 200 e 300",
    "mouse entre 200 até 300",
    "mouse acima de 200 até 300",
    "mouse a partir de 200 até 300",
    "mouse mais de 200 até 300",
    "mouse mínimo 200 até 300",
    "mouse mínimo de R$ 200 até R$ 300",
    "mouse abaixo de 200 até 300",
    "mouse menos de 200 até 300",
    "mouse até 300 acima de 200",
    "mouse até 300 a partir de 200",
    "mouse até 300 R$ 500",
    "mouse até 300 500 reais",
  ])(
    "preserva integralmente a consulta em limites conflitantes ou ambíguos (%j)",
    (query) => {
      expect(extractPriceCeiling(query)).toEqual({
        originalQuery: query,
        remainingQuery: query,
        priceCeiling: null,
      });
    },
  );

  it.each([
    ["mouse até 300 e teclado", 30_000, "até 300", "mouse e teclado"],
    ["mouse até 300 - sem fio", 30_000, "até 300", "mouse - sem fio"],
    [
      "mouse até 6 botões até R$ 300",
      30_000,
      "até R$ 300",
      "mouse até 6 botões",
    ],
    ["ram até 32 GB até R$ 600", 60_000, "até R$ 600", "ram até 32 GB"],
    ["ram até 32gb até R$ 600", 60_000, "até R$ 600", "ram até 32gb"],
    ["ram até 6000mt/s até R$ 600", 60_000, "até R$ 600", "ram até 6000mt/s"],
    [
      "monitor até 144 Hz até R$ 1.500",
      150_000,
      "até R$ 1.500",
      "monitor até 144 Hz",
    ],
    ["mouse menos de 80g até 300", 30_000, "até 300", "mouse menos de 80g"],
    [
      "monitor acima de 144 Hz até R$ 1.500",
      150_000,
      "até R$ 1.500",
      "monitor acima de 144 Hz",
    ],
    ["ram até R$ 600 32gb", 60_000, "até R$ 600", "ram 32gb"],
    ["ssd até R$ 500 1 TB", 50_000, "até R$ 500", "ssd 1 TB"],
  ])(
    "preserva conectores textuais e limites técnicos junto ao teto único em reais (%j)",
    (query, maxPriceCents, matchedText, remainingQuery) => {
      const result = extractPriceCeiling(query);

      expect(queryPriceCeilingResultSchema.parse(result)).toEqual(result);
      expect(result.remainingQuery).toBe(remainingQuery);
      expect(result.priceCeiling?.maxPriceCents).toBe(maxPriceCents);
      expect(result.priceCeiling?.matchedText).toBe(matchedText);
      expect(
        removePriceCeilingCriterion(result.originalQuery, result.priceCeiling),
      ).toBe(remainingQuery);
    },
  );

  it.each([null, undefined, 300, {}, ["mouse até 300"]])(
    "valida a entrada externa com Zod e rejeita %j",
    (invalidInput) => {
      expect(() => extractPriceCeiling(invalidInput)).toThrow(ZodError);
    },
  );
});

describe("removePriceCeilingCriterion e schemas", () => {
  it("rejeita critério desatualizado ou fora dos limites da consulta", () => {
    const extracted = extractPriceCeiling("mouse até 300");
    expect(extracted.priceCeiling).not.toBeNull();

    expect(() =>
      removePriceCeilingCriterion("teclado até 300", extracted.priceCeiling),
    ).toThrow(ZodError);
    expect(() =>
      removePriceCeilingCriterion("mouse", extracted.priceCeiling),
    ).toThrow(ZodError);
    expect(() =>
      removePriceCeilingCriterion(123, extracted.priceCeiling),
    ).toThrow(ZodError);
    expect(() =>
      priceCeilingCriterionSchema.parse({
        maxPriceCents: 30_000,
        matchedText: "até 300",
        start: 6,
        end: 10,
      }),
    ).toThrow(ZodError);
    expect(() =>
      queryPriceCeilingResultSchema.parse({
        originalQuery: "RTX 4060",
        remainingQuery: "rtx 4060",
        priceCeiling: null,
      }),
    ).toThrow(ZodError);
  });
});
