import { formatCapacity } from "@/features/catalog/capacity";
import { categoryLabels } from "@/features/catalog/category-labels";
import {
  formatTechnicalValue,
  memoryComposition,
} from "@/features/catalog/specifications";
import type { PublishedProduct } from "./dal";

type Model = PublishedProduct["model"];
type Component = Extract<Model, { role: string }>;
type Source = NonNullable<Component["kitSource"]>;
type Values<T> = T extends object ? T[keyof T] : never;
type Fact = Extract<
  Values<Model["technical"]>,
  { value: unknown } | { state: string } | undefined
>;
type Row = {
  id?: string;
  label: string;
  value?: string;
  sources?: (Source | undefined)[];
};
const states = {
  present: "Presente",
  absent: "Ausente",
  "not-applicable": "Não se aplica",
  unknown: "Não informado",
};

export function commercialQuantity(model: Model) {
  return "unitsPerKit" in model && model.unitsPerKit ? "1 kit" : "1 unidade";
}

export function productCategory(model: Model) {
  if ("role" in model) return categoryLabels[model.role];
  return categoryLabels[model.category];
}

export function specificationRows(model: Model) {
  const rows: Row[] = [
    { label: "Modelo", value: model.name },
    { label: "Marca", value: model.brand },
    { label: "Categoria", value: productCategory(model) },
  ];
  if ("role" in model) {
    if (model.hardwareRevision)
      rows.push({ label: "Revisão", value: model.hardwareRevision });
    if (model.color) rows.push({ label: "Cor", value: model.color });
    if ("subcategory" in model)
      rows.push({ label: "Tipo", value: categoryLabels[model.subcategory] });
    if (model.unitsPerKit && model.role !== "memory")
      rows.push({
        label: "Conteúdo do kit",
        value: `${model.unitsPerKit} unidades`,
        sources: [model.kitSource],
      });
    rows.push(...componentRows(model));
  } else rows.push(...otherRows(model));
  return rows;
}

function fact(label: string, item: Fact): Row {
  const value =
    item && "state" in item ? states[item.state] : formatTechnicalValue(item);
  return { label, value, sources: [item?.source] };
}

function componentRows(model: Component): Row[] {
  switch (model.role) {
    case "cpu":
      return [fact("Cooler incluso", model.technical.cooler)];
    case "motherboard":
      return [fact("Soquete", model.technical?.socket)];
    case "case":
      return [fact("Formato da placa-mãe", model.technical?.boardFormat)];
    case "cooling":
      return [fact("Diâmetro da ventoinha", model.technical?.fanDiameter)];
    case "powerSupply":
      return [fact("Potência", model.technical?.power)];
    default:
      return capacityRows(model);
  }
}
function capacityRows(
  model: Extract<Component, { role: "graphics" | "storage" | "memory" }>,
): Row[] {
  switch (model.role) {
    case "memory":
      return memoryRows(model);
    case "graphics":
      return [
        fact("Fabricante do chip", model.technical?.chipManufacturer),
        fact("Memória de vídeo", model.technical?.videoMemory),
      ];
    case "storage":
      return [
        {
          label: "Capacidade",
          value: model.capacityGb
            ? formatCapacity(model.capacityGb)
            : undefined,
          sources: [model.capacitySource],
        },
        fact("Protocolo", model.technical?.protocol),
      ];
  }
}

function memoryRows(model: Extract<Component, { role: "memory" }>): Row[] {
  const { slots, capacityGb } = memoryComposition(model, 1);
  const { moduleCapacity, generation, transferRate } = model.technical ?? {};
  const size = formatTechnicalValue(moduleCapacity);
  return [
    {
      label: "Quantidade comercial",
      value: commercialQuantity(model),
      sources: [model.kitSource],
    },
    {
      label: "Módulos",
      value: size ? `${slots} × ${size}` : String(slots),
      sources: [model.kitSource, size ? moduleCapacity?.source : undefined],
    },
    ...(!size ? [fact("Capacidade por módulo", moduleCapacity)] : []),
    {
      label: "Capacidade total",
      value: capacityGb ? `${capacityGb} GB` : undefined,
      sources: capacityGb ? [model.kitSource, moduleCapacity?.source] : [],
    },
    fact("Geração", generation),
    fact("Taxa de transferência", transferRate),
  ];
}

function otherRows(model: Exclude<Model, Component>): Row[] {
  const spec = model.technical ?? {};
  switch (model.category) {
    case "computador":
      return [
        fact("Processador", spec.processor),
        fact("Vídeo", spec.graphics),
        fact("Memória", spec.memory),
        fact("Armazenamento", spec.storage),
      ];
    case "mouse":
      return [
        fact("Sensor", spec.sensor),
        fact("Formato", spec.shape),
        fact("Comprimento", spec.length),
        fact("Largura", spec.width),
        fact("Altura", spec.height),
        fact("Bateria", spec.battery),
        fact("Peso", spec.weight),
        fact("Conexão", spec.connection),
        fact("Taxa de consulta", spec.pollingRate),
      ];
    case "headset":
      return [
        fact("Transdutores", spec.drivers),
        fact("Conexão", spec.connection),
        fact("Peso", spec.weight),
        fact("Microfone", spec.microphone),
        fact("Bateria", spec.battery),
      ];
    case "keyboard":
      return [
        fact("Tecnologia", spec.technology),
        fact("Taxa de consulta", spec.pollingRate),
        fact("Layout", spec.layout),
        fact("Switch", spec.switchType),
        fact("Tamanho", spec.size),
        fact("Conexão", spec.connection),
        fact("Rapid Trigger", spec.rapidTrigger),
      ];
    case "monitor":
      return [
        fact("Conexões", spec.ports),
        fact("Ajustes", spec.adjustments),
        fact("Diagonal", spec.diagonal),
        fact("Resolução", spec.resolution),
        fact("Painel", spec.panel),
        fact("Taxa de atualização", spec.refreshRate),
        fact("Sincronização", spec.sync),
      ];
    default:
      return [{ label: "Demais especificações" }];
  }
}
