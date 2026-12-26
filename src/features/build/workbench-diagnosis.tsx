import { severity } from "@/features/catalog/compatibility-report";
import type { readWorkbenchCompatibility } from "./actions";
type Response = NonNullable<
  Awaited<ReturnType<typeof readWorkbenchCompatibility>>
>;
export type Diagnosis = Omit<Response, "identities"> &
  Partial<Pick<Response, "identities">>;
type Check = Diagnosis["occurrences"][number];
export const states = {
  pending: "Pendente",
  attention: "Atenção",
  unverified: "Não verificado",
  conflict: "Incompatível",
  satisfied: "Compatível",
};
const rules: Record<string, string> = {
  "same-socket": "Soquete da CPU e da placa-mãe",
  "official-cpu-support-and-bios": "Suporte à CPU e versão da BIOS",
  "enough-physical-memory-slots": "Slots de memória",
  "storage-allocation": "Conexões e baias de armazenamento",
  "gpu-length": "Comprimento da placa de vídeo",
  "gpu-height": "Altura da placa de vídeo",
  "gpu-slots": "Slots de expansão",
  "gpu-thickness": "Espessura da placa de vídeo",
  "gpu-connector": "Folga do conector da placa de vídeo",
  "board-width": "Largura da placa-mãe",
  "board-format": "Formato da placa-mãe",
  "supply-format": "Formato da fonte",
  "supply-length": "Comprimento da fonte",
  "thermal-support": "Capacidade de refrigeração",
  "power-capacity": "Potência da fonte",
  "power-requirements": "Conectores de alimentação",
  "fan-placement": "Posição das ventoinhas",
  "cpu-power": "Alimentação da CPU",
  "motherboard-power": "Alimentação da placa-mãe",
  "gpu-power": "Alimentação da placa de vídeo",
  "sata-power": "Alimentação SATA",
  "shared-power-connections": "Cabos compartilhados da fonte",
  "cooler-mount": "Fixação do cooler",
  "cooler-height": "Altura do cooler",
  "cooler-socket": "Soquete do cooler",
  "board-clearance": "Espaço do cooler na placa-mãe",
  "ram-clearance": "Espaço entre memória e cooler",
  "fan-header": "Conector do cooler",
  "pump-header": "Conector da bomba",
  "lighting-header": "Conector de iluminação",
  "case-fan-header": "Conector da ventoinha do gabinete",
  "fan-position": "Posição da ventoinha",
  "fan-depth": "Espessura da ventoinha",
  "fan-diameter": "Diâmetro da ventoinha",
  "fan-radiator": "Espaço entre ventoinha e radiador",
  "radiator-position": "Posição do radiador",
  "radiator-length": "Comprimento do radiador",
  "radiator-width": "Largura do radiador",
  "radiator-depth": "Espessura do radiador com ventoinhas",
  "population-rate-limit": "Velocidade com os slots ocupados",
  "mixed-kits": "Combinação de kits",
  "mixed-transfer-rates": "Velocidades de memória",
  "profile-unverified": "Perfil de memória",
};
const guidance: Record<string, string> = {
  "insufficient-memory-slots":
    "Reduza o número de módulos ou escolha uma placa-mãe com mais slots.",
  "socket-mismatch": "Troque a CPU ou a placa-mãe para usar o mesmo soquete.",
  "bios-too-old":
    "A versão instalada é anterior à exigida. Verifique com o fabricante como atualizar a BIOS.",
  "bios-unknown": "Confira a versão da BIOS instalada na placa-mãe.",
  "unsupported-cpu":
    "A placa-mãe não aceita essa CPU. Escolha outro processador ou outra placa.",
  "unknown-release": "Confira a ordem das versões no histórico da BIOS.",
  "minimum-undocumented": "Confirme a versão mínima da BIOS com o fabricante.",
  "mixed-kits":
    "A combinação de kits pode afetar a estabilidade. Prefira módulos testados em conjunto.",
  "mixed-transfer-rates":
    "Os módulos têm velocidades diferentes. Confira a velocidade comum suportada.",
  "profile-unverified":
    "Confira se a placa-mãe e a CPU aceitam o perfil da memória.",
  "population-rate-limit":
    "Confira na tabela do fabricante a velocidade permitida para essa quantidade de módulos.",
  "missing-supply": "Selecione uma fonte para verificar a alimentação.",
  "unknown-nominal": "Confira a potência nominal na etiqueta da fonte.",
  "incomplete-demand":
    "O cálculo do consumo está incompleto. Verifique a demanda das peças antes de escolher a fonte.",
  "below-demand":
    "O consumo conhecido supera a potência da fonte. Escolha uma fonte de maior potência.",
  "below-recommendation":
    "A potência fica abaixo da recomendação. Revise a fonte para esta montagem.",
  "unknown-sizing": "Confirme a potência recomendada para esta montagem.",
  "unknown-fan-layout": "Confira a posição das ventoinhas no gabinete.",
  "optional-feature-unavailable":
    "A iluminação opcional precisa de outro conector. Confira as alternativas no manual.",
  "missing-case": "Selecione um gabinete para conferir as baias.",
  "missing-bays": "Confira as baias disponíveis no manual do gabinete.",
  "missing-ports": "Confira as portas de armazenamento no manual da placa-mãe.",
  "unknown-bay": "Confirme se a baia aceita o formato da unidade.",
  "unknown-connection":
    "Confira o formato e a interface de cada unidade e porta.",
  "shared-ports":
    "Uma porta desativa outra. Confira quais podem ser usadas ao mesmo tempo.",
  "incompatible-port":
    "Nenhuma porta aceita essa unidade. Troque a unidade ou a placa-mãe.",
  "incompatible-bay":
    "Nenhuma baia aceita a unidade. Troque a unidade ou o gabinete.",
  "insufficient-bays":
    "Faltam baias compatíveis. Reduza as unidades ou troque o gabinete.",
  "insufficient-compatible-ports":
    "Não há portas compatíveis para todas as unidades. Revise a seleção.",
  "insufficient-ports":
    "Faltam portas. Reduza as unidades ou troque a placa-mãe.",
};
const instructions: Record<string, string> = {
  "check-cpu-support":
    "Consulte a lista de processadores da revisão exata da placa-mãe e confira a BIOS mínima.",
  "check-socket-specifications":
    "Compare os soquetes nas fichas da CPU e da placa-mãe.",
  "check-memory-slot-and-kit-specifications":
    "Confira os slots da placa e quantos módulos vêm em cada kit.",
  "check-memory-specifications":
    "Confira os limites e os módulos aceitos no manual do fabricante.",
  "review-memory-selection":
    "Escolha módulos dentro dos limites informados pelo fabricante.",
};
const defaults = {
  satisfied: "Requisito atendido para as peças selecionadas.",
  pending: "Selecione as peças que faltam para concluir esta verificação.",
  unverified:
    "Faltam dados para confirmar este requisito. Consulte os manuais das peças.",
  attention: "Revise este requisito com o fabricante antes da compra.",
  conflict:
    "A seleção está fora da especificação. Troque uma das peças para atender ao requisito.",
};
const memoryReasons: Record<string, string> = {
  generation: "Geração",
  format: "Formato",
  type: "Tipo",
  "module-capacity": "Capacidade por módulo",
  "total-capacity": "Capacidade total",
  "module-count": "Número de módulos",
};
type FindingsProps = {
  report: Diagnosis;
  modelId?: string;
  names: Map<string, string>;
};
export function Findings({ report, modelId, names }: FindingsProps) {
  const checks = report.occurrences
    .filter((check) => !modelId || check.modelIds.includes(modelId))
    .sort((a, b) => severity[b.status] - severity[a.status]);
  if (!checks.length)
    return <p>Não há verificações disponíveis para este item.</p>;
  return (
    <ul className="divide-y divide-outline-variant">
      {checks.map((check) => (
        <li key={check.id} className="py-3 text-body-sm wrap-anywhere">
          <strong>
            {title(check)}
            {check.position && ` · ${check.position}`} · {states[check.status]}
          </strong>
          <p className="text-on-surface-variant">
            {check.modelIds
              .map((id) => names.get(id))
              .filter(Boolean)
              .join(" · ")}
          </p>
          {explain(check, report)}
        </li>
      ))}
    </ul>
  );
}
export function conflictDescriptions(report: Diagnosis) {
  return report.occurrences
    .filter((check) => check.status === "conflict")
    .map((check) =>
      [title(check), evidenceFor(check, report)?.value, advice(check)]
        .filter(Boolean)
        .join(" · "),
    );
}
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
function advice(check: Check) {
  if (guidance[check.reason]) return guidance[check.reason];
  if (check.ruleId === "power-supply" && check.status === "unverified")
    return "Confira os conectores e cabos exigidos pela peça e os disponíveis na fonte.";
  if (check.requirement === "thermal-support" && check.status === "unverified")
    return "Confirme se o cooler consegue refrigerar essa CPU. A presença do cooler não comprova a capacidade térmica.";
  return instructions[check.action] ?? defaults[check.status];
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
function title(check: Check) {
  const rule = rules[check.requirement];
  if (rule) return rule;
  if (check.ruleId !== "memory-support") return "Encaixe e conexões";
  const target = check.requirement.startsWith("board-")
    ? "Memória da placa-mãe"
    : "Controlador de memória da CPU";
  const reason = memoryReasons[check.reason];
  return reason ? `${target} · ${reason}` : target;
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
function evidenceFor(check: Check, { evidence }: Diagnosis) {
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
function explain(check: Check, report: Diagnosis) {
  const detail = evidenceFor(check, report);
  return (
    <>
      <p>
        {detail?.value} {advice(check)}
      </p>
      {detail?.source && (
        <p className="text-on-surface-variant">{detail.source}</p>
      )}
    </>
  );
}
