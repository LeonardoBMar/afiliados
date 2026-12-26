import { expect, it } from "vitest";
import { checkCpuSupport } from "./cpu-support";

const source = {
  kind: "manufacturer",
  reference: "Lista de CPUs · placa A rev. 2",
};
const cpu = { role: "cpu", id: "p" };
const motherboard = {
  role: "motherboard",
  id: "b",
  hardwareRevision: "2",
  technical: { chipset: { value: "B550", source } },
};
const support = {
  cpuId: "p",
  motherboardId: "b",
  hardwareRevision: "2",
  chipset: "B550",
  source,
  supported: true,
  minimumBios: "F9",
  releaseOrder: ["F2", "F9", "F10"],
};
const input = { cpu, motherboard, support };
const installed = {
  motherboardId: "b",
  hardwareRevision: "2",
  version: "F10",
  source: "owner",
};

it.each([
  ["F10", "satisfied", "bios-sufficient", "none"],
  ["F9", "satisfied", "bios-sufficient", "none"],
  ["F2", "attention", "bios-too-old", "check-bios-update"],
  ["F11", "unverified", "unknown-release", "check-bios-history"],
])(
  "usa a sequência oficial para a BIOS %s da placa reaproveitada",
  (version, status, reason, action) => {
    const ownedBoard = { ...installed, version };
    expect(checkCpuSupport({ ...input, ownedBoard })).toMatchObject({
      status,
      reason,
      action,
      ownedBoard,
      support: { source },
      cpuId: "p",
      motherboardId: "b",
    });
  },
);
it("pede conferência sem atribuir a BIOS de outra revisão à placa", () => {
  for (const ownedBoard of [
    undefined,
    { ...installed, hardwareRevision: "1" },
    { ...installed, motherboardId: "other" },
  ]) {
    const result = checkCpuSupport({ ...input, ownedBoard });
    expect(result).toMatchObject({
      status: "attention",
      reason: "bios-unknown",
      action: "check-installed-bios",
    });
    expect(result.ownedBoard).toBeUndefined();
  }
});
it("exige correspondência exata da evidência oficial", () => {
  for (const patch of [
    { hardwareRevision: "1" },
    { chipset: "B450" },
    { cpuId: "other" },
    { motherboardId: "x" },
    { source: undefined },
    { source: { ...source, reference: " " } },
  ]) {
    expect(
      checkCpuSupport({ ...input, support: { ...support, ...patch } }),
    ).toMatchObject({
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-cpu-support",
    });
  }
});
it("distingue suporte negado, ausência de dados e ausência de peça", () => {
  const { cpuId, motherboardId, chipset, hardwareRevision } = support;
  const unsupported = {
    cpuId,
    motherboardId,
    chipset,
    hardwareRevision,
    source,
    supported: false,
  };
  expect(checkCpuSupport({ ...input, support: unsupported })).toMatchObject({
    status: "conflict",
    reason: "unsupported-cpu",
    action: "change-cpu-or-motherboard",
    support: { source },
  });
  expect(checkCpuSupport({ cpu, motherboard })).toMatchObject({
    status: "unverified",
  });
  expect(checkCpuSupport({ cpu })).toMatchObject({ status: "pending" });
  expect(() => checkCpuSupport({ ...input, cpu: motherboard })).toThrow();
  expect(() =>
    checkCpuSupport({ ...input, cpu: { ...cpu, id: "b" } }),
  ).toThrow();
});

it("não inventa uma ordem para versões sem histórico ou uma BIOS mínima ausente", () => {
  const undocumented = { ...support, minimumBios: undefined };
  expect(
    checkCpuSupport({ ...input, support: undocumented, ownedBoard: installed }),
  ).toMatchObject({ status: "unverified", reason: "minimum-undocumented" });
  expect(
    checkCpuSupport({
      ...input,
      support: { ...support, releaseOrder: undefined },
      ownedBoard: installed,
    }),
  ).toMatchObject({ status: "unverified", reason: "unknown-release" });
  expect(
    checkCpuSupport({
      ...input,
      support: { ...support, releaseOrder: ["F9", "F9"] },
      ownedBoard: installed,
    }),
  ).toMatchObject({ status: "unverified" });
});
