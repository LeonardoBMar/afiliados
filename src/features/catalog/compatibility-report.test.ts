import { describe, expect, it } from "vitest";

import { summarizeCompatibility } from "./compatibility-report";
import type { OccurrenceInput } from "./compatibility-report";

const socketConflict = {
  ruleId: "cpu-motherboard-socket",
  version: 1,
  requirement: "Soquete da CPU e da placa-mãe",
  modelIds: ["cpu-am5", "board-am4"],
  status: "conflict",
  reason: "O soquete AM5 não encaixa em AM4.",
  action: "Escolha uma placa-mãe AM5.",
} satisfies OccurrenceInput;

describe("summarizeCompatibility", () => {
  it("counts a shared conflict once and refers to it from each affected model", () => {
    const result = summarizeCompatibility(
      ["unrelated", "cpu-am5", "board-am4", "cpu-am5"],
      [
        socketConflict,
        { ...socketConflict, modelIds: ["board-am4", "cpu-am5", "cpu-am5"] },
      ],
    );

    expect(result.summary).toEqual({
      status: "conflict",
      conflicts: 1,
      partial: false,
    });
    expect(result.occurrences).toHaveLength(1);
    expect(result.occurrences[0]).toMatchObject({
      ...socketConflict,
      modelIds: ["board-am4", "cpu-am5"],
    });
    const id = result.occurrences[0]?.id;
    expect(id).toEqual(expect.any(String));
    expect(result.lines).toEqual([
      { modelId: "board-am4", occurrenceIds: [id] },
      { modelId: "cpu-am5", occurrenceIds: [id] },
      { modelId: "unrelated", occurrenceIds: [] },
    ]);
  });

  it("keeps different positions, requirements, rule versions and model sets separate", () => {
    const base = {
      ...socketConflict,
      ruleId: "case-fan-size",
      modelIds: ["case", "fan"],
      position: "front",
    };

    const { occurrences, summary } = summarizeCompatibility(
      ["fan", "case", "other"],
      [
        base,
        { ...base, position: "rear" },
        { ...base, position: undefined },
        { ...base, requirement: "Folga da ventoinha" },
        { ...base, version: 2 },
        { ...base, ruleId: "other-rule" },
        { ...base, modelIds: ["case", "other"] },
      ],
    );

    expect(occurrences).toHaveLength(7);
    expect(new Set(occurrences.map(({ id }) => id)).size).toBe(7);
    expect(summary.conflicts).toBe(7);
  });

  it("keeps identities distinct when model IDs contain delimiters", () => {
    const { occurrences } = summarizeCompatibility(
      ["case", "fan", "case|fan"],
      [
        { ...socketConflict, modelIds: ["case", "fan"] },
        { ...socketConflict, modelIds: ["case|fan"] },
      ],
    );

    expect(occurrences).toHaveLength(2);
    expect(occurrences[0]?.id).not.toBe(occurrences[1]?.id);
  });

  it("keeps report and occurrence identity stable when input order changes", () => {
    const inputs = [
      { ...socketConflict, reason: "Outro motivo" },
      socketConflict,
      { ...socketConflict, partial: true, status: "satisfied" },
      { ...socketConflict, requirement: "Versão da BIOS" },
    ] satisfies readonly OccurrenceInput[];

    const original = summarizeCompatibility(["cpu-am5", "board-am4"], inputs);
    const reordered = summarizeCompatibility(
      ["board-am4", "cpu-am5"],
      [...inputs].reverse().map((input) => ({
        ...input,
        modelIds: [...input.modelIds].reverse(),
      })),
    );

    expect(reordered).toEqual(original);
    expect(original.summary).toEqual({
      status: "conflict",
      conflicts: 2,
      partial: true,
    });
    expect(
      original.occurrences.every(({ status }) => status === "conflict"),
    ).toBe(true);
    const updated = summarizeCompatibility(
      ["board-am4", "cpu-am5"],
      [{ ...socketConflict, status: "satisfied", reason: "Novo resultado" }],
    );
    const previous = original.occurrences.find(
      ({ requirement }) => requirement === socketConflict.requirement,
    );
    expect(updated.occurrences[0]?.id).toBe(previous?.id);
  });

  it("links a pending check to the known model and keeps lines with no checks", () => {
    const result = summarizeCompatibility(
      ["other", "cpu-am5"],
      [
        {
          ...socketConflict,
          status: "pending",
          modelIds: [undefined, "cpu-am5"],
        },
      ],
    );

    expect(result.summary).toEqual({
      status: "pending",
      conflicts: 0,
      partial: true,
    });
    expect(result.occurrences[0]?.modelIds).toEqual(["cpu-am5"]);
    expect(result.lines).toEqual([
      { modelId: "cpu-am5", occurrenceIds: [result.occurrences[0]?.id] },
      { modelId: "other", occurrenceIds: [] },
    ]);
  });

  it.each([
    ["pending", "pending", true],
    ["unverified", "unverified", true],
    ["attention", "attention", false],
    ["satisfied", "satisfied", false],
  ] as const)(
    "summarizes a %s check alongside a satisfied check",
    (status, expected, partial) => {
      const result = summarizeCompatibility(
        ["cpu-am5", "board-am4"],
        [
          { ...socketConflict, status: "satisfied" },
          { ...socketConflict, status, requirement: "Suporte da BIOS" },
        ],
      );

      expect(result.summary).toEqual({
        status: expected,
        conflicts: 0,
        partial,
      });
    },
  );

  it("keeps an attention result visible when another check lacks evidence", () => {
    const { summary } = summarizeCompatibility(
      ["cpu-am5", "board-am4"],
      [
        { ...socketConflict, status: "attention" },
        {
          ...socketConflict,
          status: "unverified",
          requirement: "Suporte da BIOS",
        },
      ],
    );

    expect(summary).toEqual({
      status: "attention",
      conflicts: 0,
      partial: true,
    });
  });

  it("keeps summary unverified with no checks or explicitly partial coverage", () => {
    for (const inputs of [
      [],
      [{ ...socketConflict, status: "satisfied", partial: true }],
    ] satisfies readonly OccurrenceInput[][]) {
      const { summary } = summarizeCompatibility(
        ["cpu-am5", "board-am4"],
        inputs,
      );

      expect(summary).toEqual({
        status: "unverified",
        conflicts: 0,
        partial: true,
      });
    }
  });
});
