import type { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
type Diagnosis = ReturnType<typeof evaluateBuildCompatibility>;
type Check = Diagnosis["occurrences"][number];
function slotEvidence({
  memory,
  motherboard,
  requiredSlots,
}: Diagnosis["evidence"]["slots"]) {
  const slots = motherboard?.memorySlots;
  if (!slots || !("value" in slots) || requiredSlots === undefined) return;
  const unit = requiredSlots === 1 ? "slot" : "slots";
  const sources = [
    slots.source.reference,
    ...memory.map((item) => item.kitSource?.reference).filter(Boolean),
  ];
  return {
    value: `A montagem precisa de ${requiredSlots} ${unit} e a placa-mãe oferece ${slots.value}.`,
    source: [...new Set(sources)].join(" · "),
  };
}
function socketEvidence({ cpu, motherboard }: Diagnosis["evidence"]["socket"]) {
  const processor = cpu?.socket;
  const board = motherboard?.socket;
  return {
    value: [
      processor && "value" in processor && `A CPU usa ${processor.value}.`,
      board && "value" in board && `A placa-mãe usa ${board.value}.`,
    ]
      .filter(Boolean)
      .join(" "),
    source: [processor, board]
      .map((socket) => socket?.source?.reference)
      .filter(Boolean)
      .join(" · "),
  };
}
function powerEvidence({
  nominal,
  demand,
  sizing,
}: Diagnosis["evidence"]["power"]) {
  return {
    value: [
      nominal &&
        "value" in nominal &&
        `Potência nominal de ${nominal.value} W.`,
      demand.watts !== undefined &&
        `Consumo conhecido de ${demand.watts.toLocaleString("pt-BR")} W.`,
      sizing && `Recomendação de ${sizing.watts} W.`,
    ]
      .filter(Boolean)
      .join(" "),
    source: [nominal?.source?.reference, sizing?.source.reference]
      .filter(Boolean)
      .join(" · "),
  };
}
function biosEvidence({
  support,
  ownedBoard,
}: Diagnosis["evidence"]["cpuSupport"]) {
  return {
    value: [
      support?.supported &&
        support.minimumBios &&
        `BIOS mínima ${support.minimumBios}.`,
      ownedBoard && `Versão informada ${ownedBoard.version}.`,
    ]
      .filter(Boolean)
      .join(" "),
    source: support?.source.reference,
  };
}
function memoryEvidence(
  check: Check,
  { checks, totalGb, memory }: Diagnosis["evidence"]["memory"],
) {
  const support = checks.find(({ requirement }) =>
    check.requirement.startsWith(`${requirement}-`),
  );
  if (!support) return;
  const { limits } = support;
  const sources = memory.map(
    (item) => item.technical?.moduleCapacity?.source?.reference,
  );
  return {
    value: [
      totalGb !== undefined && `Memória selecionada de ${totalGb} GB.`,
      limits?.maxCapacityGb &&
        `Capacidade máxima de ${limits.maxCapacityGb} GB.`,
      limits?.generations &&
        `Gerações aceitas · ${limits.generations.join(", ")}.`,
    ]
      .filter(Boolean)
      .join(" "),
    source: [
      ...new Set([...sources, limits?.source.reference].filter(Boolean)),
    ].join(" · "),
  };
}
export function evidenceFor(check: Check, { evidence }: Diagnosis) {
  if (check.ruleId === "memory-support")
    return memoryEvidence(check, evidence.memory);
  switch (check.requirement) {
    case "enough-physical-memory-slots":
      return slotEvidence(evidence.slots);
    case "same-socket":
      return socketEvidence(evidence.socket);
    case "power-capacity":
      return powerEvidence(evidence.power);
    case "official-cpu-support-and-bios":
      return biosEvidence(evidence.cpuSupport);
  }
}
