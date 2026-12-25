import { expect, it } from "vitest";
import { checkStorageCompatibility } from "./storage-compatibility";

const manual = { kind: "manual", reference: "Placa A, p. 12" };
const sheet = { kind: "manufacturer", reference: "Ficha do disco" };
const caseSource = { kind: "manual", reference: "Gabinete, p. 6" };
const sata = { interface: "SATA", protocol: "SATA" };
const sataPort = { id: "SATA1", kind: "sata", modes: [sata] };
function board(ports: unknown[]) {
  return {
    id: "board",
    role: "motherboard",
    technical: { storagePorts: { source: manual, ports } },
  };
}
const bay = { id: "B1", formats: ["2.5", "3.5"] };
const enclosure = {
  id: "box",
  role: "case",
  technical: {
    storageBays: {
      source: caseSource,
      bays: [bay, { id: "B2", formats: ["2.5"] }],
    },
  },
};
function drive(id: string, format: string, mode = sata) {
  return {
    model: {
      role: "storage",
      id,
      subcategory: format === "3.5" ? "hdd" : "ssd",
      technical: {
        protocol: { value: mode.protocol, source: sheet },
        connection: { format, interface: mode.interface, source: sheet },
      },
    },
    quantity: 1,
  };
}
const ssd = drive("ssd", "2.5");
const hdd = drive("hdd", "3.5");
const basic = {
  motherboard: board([sataPort]),
  case: enclosure,
  storage: [ssd],
};

it("reserva porta e baia para o SSD SATA e informa a demanda de energia a BAN05", () => {
  const result = checkStorageCompatibility(basic);
  expect(result).toMatchObject({
    ruleId: "storage-connections",
    version: 1,
    status: "satisfied",
    assignments: [{ modelId: "ssd", unit: 1, portId: "SATA1", bayId: "B1" }],
    power: [{ modelId: "ssd", quantity: 1, via: "sata-power", source: sheet }],
    motherboard: { id: "board", storagePorts: { source: manual } },
    case: { id: "box", storageBays: { source: caseSource } },
    action: "none",
  });
});
it("não duplica uma porta SATA para duas unidades da mesma linha", () => {
  expect(
    checkStorageCompatibility({ ...basic, storage: [{ ...ssd, quantity: 2 }] }),
  ).toMatchObject({
    status: "conflict",
    reason: "insufficient-ports",
    action: "review-storage-ports",
    assignments: [],
    power: [{ quantity: 2 }],
  });
});
const nvme = { interface: "PCIe", protocol: "NVMe" };
const m2 = { id: "M1", kind: "m2", modes: [nvme], formats: ["M.2 2280"] };
const moduleDrive = drive("nvme", "M.2 2280", nvme);
const m2Sata = drive("m2s", "M.2 2280");
it.each([moduleDrive, m2Sata])(
  "usa o slot e a alimentação dele sem exigir gabinete para $model.id",
  (item) => {
    const result = checkStorageCompatibility({
      motherboard: board([{ ...m2, modes: [sata, nvme] }]),
      storage: [item],
    });
    expect(result).toMatchObject({
      status: "satisfied",
      power: [{ via: "slot" }],
      assignments: [{ portId: "M1" }],
    });
    expect(result.assignments[0]?.bayId).toBeUndefined();
  },
);
it.each([
  [m2, m2Sata],
  [m2, drive("short", "M.2 2230", nvme)],
  [
    { ...m2, modes: [{ interface: "SATA", protocol: "NVMe" }, sata] },
    moduleDrive,
  ],
  [sataPort, moduleDrive],
] as const)(
  "exige formato e par de protocolo e interface no mesmo recurso (%#)",
  (port, item) => {
    expect(
      checkStorageCompatibility({
        ...basic,
        motherboard: board([port]),
        storage: [item],
      }),
    ).toMatchObject({
      status: "conflict",
      reason: "incompatible-port",
      modelId: item.model.id,
      assignments: [],
    });
  },
);
it("distingue ficha incompleta de componente ausente", () => {
  expect(checkStorageCompatibility({ storage: [ssd] }).status).toBe("pending");
  expect(checkStorageCompatibility({ ...basic, storage: [] }).status).toBe(
    "pending",
  );
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard: { id: "board", role: "motherboard" },
    }).status,
  ).toBe("unverified");
  const unknown = {
    ...ssd,
    model: {
      ...ssd.model,
      technical: { protocol: ssd.model.technical.protocol },
    },
  };
  expect(
    checkStorageCompatibility({ ...basic, storage: [unknown] }),
  ).toMatchObject({
    status: "unverified",
    assignments: [],
    power: [{ via: "unknown" }],
  });
});
const second = { ...sataPort, id: "SATA2" };
const shared = { ...m2, disables: ["SATA1"] };
it("realoca o NVMe para não desativar a única porta SATA em qualquer ordem", () => {
  const ports = [shared, { ...m2, id: "M2" }, sataPort];
  const selection = {
    ...basic,
    motherboard: board(ports),
    storage: [ssd, moduleDrive],
  };
  const result = checkStorageCompatibility(selection);
  expect(result).toMatchObject({
    status: "satisfied",
    assignments: [
      { modelId: "nvme", portId: "M2" },
      { modelId: "ssd", portId: "SATA1", bayId: "B1" },
    ],
  });
  expect(
    checkStorageCompatibility({ ...selection, storage: [moduleDrive, ssd] }),
  ).toEqual(result);
  expect(
    checkStorageCompatibility({
      ...selection,
      motherboard: board([...ports].reverse()),
    }).assignments,
  ).toEqual(result.assignments);
});
it("indica o bloqueio de SATA pelo M.2 quando não há alternativa", () => {
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard: board([sataPort, shared]),
      storage: [ssd, moduleDrive],
    }),
  ).toMatchObject({
    status: "conflict",
    reason: "shared-ports",
    assignments: [],
    action: "review-storage-ports",
  });
});
it("respeita portas desativadas mesmo para quantidades grandes", () => {
  const motherboard = board([sataPort, { ...second, disabled: true }]);
  for (const quantity of [2, Number.MAX_SAFE_INTEGER]) {
    expect(
      checkStorageCompatibility({
        ...basic,
        motherboard,
        storage: [{ ...ssd, quantity }],
      }).status,
    ).toBe("conflict");
  }
});
it("reserva portas e baias distintas por unidade, inclusive para dois discos idênticos", () => {
  const motherboard = board([second, sataPort]);
  const result = checkStorageCompatibility({
    ...basic,
    motherboard,
    storage: [{ ...ssd, quantity: 2 }],
  });
  expect(result.assignments).toEqual([
    { modelId: "ssd", unit: 1, portId: "SATA1", bayId: "B1" },
    { modelId: "ssd", unit: 2, portId: "SATA2", bayId: "B2" },
  ]);
});
it("move o SSD de 2.5 para liberar a única baia de 3.5 do HD", () => {
  const first = { ...ssd, model: { ...ssd.model, id: "a" } };
  const selection = {
    ...basic,
    motherboard: board([second, sataPort]),
    storage: [first, hdd],
  };
  const result = checkStorageCompatibility(selection);
  expect(result).toMatchObject({
    status: "satisfied",
    assignments: [
      { modelId: "a", bayId: "B2" },
      { modelId: "hdd", bayId: "B1" },
    ],
  });
  expect(
    checkStorageCompatibility({ ...selection, case: undefined }).status,
  ).toBe("pending");
  expect(
    checkStorageCompatibility({
      ...selection,
      case: { id: "box", role: "case" },
    }).status,
  ).toBe("unverified");
  expect(
    checkStorageCompatibility({
      ...selection,
      storage: [{ ...hdd, quantity: 2 }],
    }),
  ).toMatchObject({ status: "conflict", reason: "insufficient-bays" });
});
it("tenta uma porta com evidência completa antes de declarar incerteza", () => {
  const partial = { ...m2, formats: undefined };
  const storage = [moduleDrive];
  expect(
    checkStorageCompatibility({ motherboard: board([partial]), storage })
      .status,
  ).toBe("unverified");
  expect(
    checkStorageCompatibility({
      motherboard: board([partial, { ...m2, id: "M2" }]),
      storage,
    }).assignments[0]?.portId,
  ).toBe("M2");
});
it("preserva o conflito de baia mesmo se a placa não tem ficha de portas", () => {
  const box = {
    ...enclosure,
    technical: {
      storageBays: { source: caseSource, bays: [{ ...bay, disabled: true }] },
    },
  };
  expect(
    checkStorageCompatibility({
      ...basic,
      case: box,
      motherboard: { id: "board", role: "motherboard" },
    }),
  ).toMatchObject({ status: "conflict", reason: "insufficient-bays" });
});
it("não confirma nem rejeita um formato de baia não documentado", () => {
  const box = {
    ...enclosure,
    technical: { storageBays: { source: caseSource, bays: [{ id: "B1" }] } },
  };
  expect(checkStorageCompatibility({ ...basic, case: box })).toMatchObject({
    status: "unverified",
    reason: "unknown-bay",
  });
});
it("rejeita IDs duplicados, compartilhamentos inexistentes e quantidades inválidas", () => {
  for (const ports of [
    [sataPort, sataPort],
    [shared],
    [{ ...sataPort, disables: ["SATA1"] }],
  ]) {
    expect(() =>
      checkStorageCompatibility({ ...basic, motherboard: board(ports) }),
    ).toThrow();
  }
  expect(() =>
    checkStorageCompatibility({ ...basic, storage: [ssd, ssd] }),
  ).toThrow();
  expect(() =>
    checkStorageCompatibility({ ...basic, storage: [{ ...ssd, quantity: 0 }] }),
  ).toThrow();
});
it("não completa a montagem com a ficha de uma porta desativada", () => {
  const motherboard = board([{ ...m2, disabled: true }, sataPort]);
  expect(
    checkStorageCompatibility({ motherboard, storage: [moduleDrive] }),
  ).toMatchObject({ status: "conflict", reason: "incompatible-port" });
});
it("não aplica ao NVMe a desativação de SATA exclusiva de um M.2 SATA", () => {
  const dual = { ...m2, modes: [nvme, { ...sata, disables: ["SATA1"] }] };
  const motherboard = board([sataPort, dual]);
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard,
      storage: [ssd, moduleDrive],
    }).status,
  ).toBe("satisfied");
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard,
      storage: [ssd, m2Sata],
    }),
  ).toMatchObject({ status: "conflict", reason: "shared-ports" });
});
it("troca as unidades de slot quando o bloqueio depende do modo usado", () => {
  const dual = { ...m2, modes: [nvme, { ...sata, disables: ["SATA1"] }] };
  const other = { ...m2, id: "M2", modes: [sata, nvme] };
  const result = checkStorageCompatibility({
    ...basic,
    motherboard: board([sataPort, dual, other]),
    storage: [ssd, moduleDrive, m2Sata],
  });
  expect(result).toMatchObject({
    status: "satisfied",
    assignments: [
      { modelId: "m2s", portId: "M2" },
      { modelId: "nvme", portId: "M1" },
      { modelId: "ssd", portId: "SATA1" },
    ],
  });
});
it("não combina modos desconhecidos como se ambos liberassem as portas", () => {
  const dual = {
    ...m2,
    modes: [
      { ...sata, disables: ["SATA1"] },
      { ...nvme, disables: ["SATA2"] },
    ],
  };
  const unknown = {
    model: {
      ...moduleDrive.model,
      technical: { connection: { format: "M.2 2280", source: sheet } },
    },
    quantity: 1,
  };
  const motherboard = board([dual, sataPort, second]);
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard,
      storage: [unknown, ssd, hdd],
    }),
  ).toMatchObject({ status: "conflict", reason: "shared-ports" });
  expect(
    checkStorageCompatibility({
      ...basic,
      motherboard,
      storage: [unknown, ssd],
    }).status,
  ).toBe("unverified");
});
it("conserva o conflito da baia mesmo sem placa selecionada", () => {
  const box = {
    ...enclosure,
    technical: {
      storageBays: {
        source: caseSource,
        bays: [{ id: "B", formats: ["2.5"] }],
      },
    },
  };
  expect(
    checkStorageCompatibility({ case: box, storage: [hdd] }),
  ).toMatchObject({
    status: "conflict",
    reason: "incompatible-bay",
    modelId: "hdd",
  });
});
it("identifica disputa pela única porta SATA sem culpar o compartilhamento", () => {
  const result = checkStorageCompatibility({
    ...basic,
    motherboard: board([m2, sataPort]),
    storage: [{ ...ssd, quantity: 2 }],
  });
  expect(result).toMatchObject({
    status: "conflict",
    reason: "insufficient-compatible-ports",
    candidates: [
      { modelId: "ssd", unit: 1, portIds: ["SATA1"] },
      { modelId: "ssd", unit: 2, portIds: ["SATA1"] },
    ],
  });
});
