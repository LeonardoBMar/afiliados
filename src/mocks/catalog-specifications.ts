export function processorSpecsFor(
  manualLabel: string,
  state: "present" | "absent",
) {
  return {
    socket:
      manualLabel === "cpu-b"
        ? { value: "AM5", source: dataSheet(manualLabel) }
        : undefined,
    cooler: {
      state,
      source: {
        kind: "manual" as const,
        reference: `Manual simulado de ${manualLabel}`,
      },
    },
  };
}

export function dataSheet(id: string) {
  return {
    kind: "manufacturer",
    reference: `Ficha simulada de ${id}`,
  } as const;
}

export function memorySpecsFor(id: string) {
  const source = dataSheet(id);
  return {
    generation: { value: "DDR4", source },
    moduleCapacity: { value: 8, unit: "GB", source },
    transferRate: { value: 3200, unit: "MT/s", source },
  } as const;
}

export const specifications = {
  cpu: { summary: "8 threads", detail: "4 núcleos e vídeo integrado." },
  motherboard: { summary: "Micro-ATX", detail: "Chipset B550 e soquete AM4." },
  memory: { summary: "3.200 MT/s", detail: "DDR4 de 8 GB por módulo." },
  storage: { summary: "Formato M.2", detail: "1 TB com interface PCIe NVMe." },
  powerSupply: { summary: "550 W", detail: "Certificação 80 PLUS Bronze." },
  case: { summary: "Mid tower", detail: "Aceita placas-mãe ATX e Micro-ATX." },
};

export function baseSpecs() {
  return {
    cpu: processorSpecsFor("cpu", "present"),
    memory: memorySpecsFor("memory"),
    powerSupply: {
      power: { value: 550, unit: "W", source: dataSheet("powerSupply") },
    },
    motherboard: {
      socket: { value: "AM4", source: dataSheet("motherboard") },
      memorySlots: {
        value: 4,
        unit: "slots",
        source: dataSheet("motherboard"),
      },
    },
    case: { boardFormat: { value: "ATX", source: dataSheet("case") } },
    storage: { protocol: { value: "NVMe", source: dataSheet("storage") } },
  };
}
export function graphicsSpecsFor(id: string, value: number) {
  return { videoMemory: { value, unit: "GB", source: dataSheet(id) } } as const;
}

export const coolerSpecs = {
  fanDiameter: { value: 120, unit: "mm", source: dataSheet("cooling") },
} as const;

export function towerInclusions(ids: ReadonlySet<string>) {
  const id = ["cpu", "cpu-b", "cpu-c"].find((modelId) => ids.has(modelId));
  return {
    graphics: {
      cpu: { id: "cpu" },
      motherboard: { id: "motherboard" },
      usable: true as const,
      source: dataSheet("vídeo integrado da Torre A"),
    },
    cooling: id
      ? {
          cpu: { id },
          adequate: true as const,
          source: dataSheet(`dimensionamento do cooler de ${id}`),
        }
      : undefined,
  };
}
