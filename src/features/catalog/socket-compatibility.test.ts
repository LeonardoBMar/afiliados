import { expect, it } from "vitest";
import { checkSocketCompatibility } from "./socket-compatibility";

const cpuSocket = {
  value: "AM5",
  source: { kind: "manufacturer", reference: "Ficha da CPU" },
};
const boardSocket = {
  value: "AM4",
  source: { kind: "manual", reference: "Manual da placa, p. 6" },
};
const cpu = {
  id: "processor-a",
  role: "cpu",
  technical: { socket: cpuSocket, cooler: { state: "unknown" } },
};
const motherboard = {
  id: "board-b",
  role: "motherboard",
  technical: { socket: boardSocket },
};

it("registra um único conflito de soquete para CPU AM5 e placa AM4 com fontes", () => {
  expect(checkSocketCompatibility({ cpu, motherboard })).toEqual({
    ruleId: "cpu-motherboard-socket",
    version: 1,
    requirement: "same-socket",
    cpu: { modelId: "processor-a", socket: cpuSocket },
    motherboard: { modelId: "board-b", socket: boardSocket },
    status: "conflict",
    reason: "socket-mismatch",
    action: "change-cpu-or-motherboard",
  });
});

it("confirma somente o requisito de soquete e mantém a grafia de cada fonte", () => {
  const socket = { ...boardSocket, value: "am5" };
  const board = { ...motherboard, technical: { socket } };
  expect(checkSocketCompatibility({ cpu, motherboard: board })).toMatchObject({
    requirement: "same-socket",
    status: "satisfied",
    reason: "socket-match",
    action: "none",
    motherboard: { socket },
  });
});

it.each([{ cpu }, { motherboard }, {}])(
  "aguarda a seleção das peças ausentes em %j",
  (selection) => {
    expect(checkSocketCompatibility(selection)).toMatchObject({
      status: "pending",
      reason: "missing-component",
      action: "select-missing-components",
    });
  },
);

it.each([
  undefined,
  { socket: { state: "unknown" } },
  { socket: { state: "absent", source: cpuSocket.source } },
  { socket: { state: "not-applicable", source: cpuSocket.source } },
  { socket: { value: "AM4" } },
  { socket: { value: "AM5", source: { kind: "seller", reference: "Loja" } } },
  { socket: { value: "AM5", source: { kind: "manual", reference: " " } } },
])(
  "não conclui pelo título, ID ou descrição da CPU com ficha %j",
  (technical) => {
    const processor = {
      ...cpu,
      id: "cpu-am4",
      name: "CPU AM4",
      specifications: { detail: "Soquete AM4" },
      technical,
    };
    expect(
      checkSocketCompatibility({ cpu: processor, motherboard }),
    ).toMatchObject({
      status: "unverified",
      reason: "insufficient-evidence",
      action: "check-socket-specifications",
      cpu: { modelId: "cpu-am4" },
      motherboard: { socket: boardSocket },
    });
  },
);

it("conserva a origem de um dado desconhecido da placa sem aprovar o par", () => {
  const socket = { state: "unknown", source: boardSocket.source };
  const board = { ...motherboard, technical: { socket } };
  expect(checkSocketCompatibility({ cpu, motherboard: board })).toMatchObject({
    status: "unverified",
    cpu: { socket: cpuSocket },
    motherboard: { modelId: "board-b", socket },
  });
});

it("rejeita papéis trocados e o mesmo ID usado para peças diferentes", () => {
  expect(() =>
    checkSocketCompatibility({ cpu: motherboard, motherboard: cpu }),
  ).toThrow();
  expect(() =>
    checkSocketCompatibility({
      cpu,
      motherboard: { ...motherboard, id: cpu.id },
    }),
  ).toThrow();
});
