import { describe, expect, it } from "vitest";
import {
  checkPowerConnections,
  powerInventorySchema,
  powerRequirementsSchema,
} from "./power-connectors";

const source = { kind: "manual", reference: "Manual da variante" };
type Standard = ReturnType<
  typeof powerRequirementsSchema.parse
>["connectors"][number]["standard"];
type Adapter = NonNullable<
  ReturnType<typeof powerInventorySchema.parse>["adapters"]
>[number];

function cable(id: string, ...standards: Standard[]) {
  return {
    id,
    connectors: standards.map((standard, index) => ({
      id: `${id}-${index}`,
      standard,
    })),
  };
}

function item(
  modelId: string,
  standard: Standard,
  options: {
    connectors?: number;
    units?: number;
    distinctCables?: boolean;
  } = {},
) {
  return {
    modelId,
    quantity: options.units ?? 1,
    requirements: powerRequirementsSchema.parse({
      source,
      connectors: [
        {
          standard,
          quantity: options.connectors ?? 1,
          distinctCables: options.distinctCables,
        },
      ],
    }),
  };
}
function supply(cables: ReturnType<typeof cable>[], adapters?: Adapter[]) {
  return {
    supplyId: "supply",
    inventory: powerInventorySchema.parse({ source, cables, adapters }),
  };
}

const graphicsAdapter: Adapter = {
  id: "included-gpu-adapter",
  supportedModelIds: ["gpu"],
  source: { kind: "manufacturer", reference: "Ficha exata da fonte e da GPU" },
  inputs: [{ standard: "pcie-8", quantity: 2, distinctCables: true }],
  output: "12v-2x6",
};

describe("checkPowerConnections", () => {
  it("distingue fonte ausente, inventário desconhecido e exigência desconhecida", () => {
    const board = item("board", "atx-24");
    expect(checkPowerConnections({ items: [board] })).toMatchObject([
      { requirement: "motherboard-power", status: "pending" },
    ]);
    expect(
      checkPowerConnections({ supplyId: "supply", items: [board] }),
    ).toMatchObject([
      { requirement: "motherboard-power", status: "unverified" },
    ]);
    expect(
      checkPowerConnections({
        ...supply([]),
        items: [{ modelId: "board", quantity: 1 }],
      }),
    ).toMatchObject([
      { requirement: "power-requirements", status: "unverified" },
    ]);
  });

  it("relata placa-mãe, CPU, GPU e SATA em verificações separadas", () => {
    const results = checkPowerConnections({
      ...supply([
        cable("atx", "atx-24"),
        cable("cpu", "eps-8"),
        cable("gpu", "pcie-8"),
        cable("sata", "sata-power", "sata-power"),
      ]),
      items: [
        item("board", "atx-24"),
        item("cpu", "eps-8"),
        item("gpu", "pcie-8"),
        item("disk", "sata-power", { units: 2 }),
      ],
    });
    expect(results).toMatchObject([
      {
        requirement: "motherboard-power",
        status: "satisfied",
        modelIds: ["supply", "board"],
      },
      { requirement: "cpu-power", status: "satisfied" },
      { requirement: "gpu-power", status: "satisfied" },
      { requirement: "sata-power", status: "satisfied" },
    ]);
    expect(results[0]?.evidence).toMatchObject({
      inventory: { source },
      items: [{ modelId: "board", requirements: { source } }],
    });
  });

  it("distingue EPS de PCIe e mantém uma falta confirmada quando outro modelo é desconhecido", () => {
    expect(
      checkPowerConnections({
        ...supply([cable("gpu", "pcie-8")]),
        items: [item("cpu", "eps-8"), { modelId: "gpu", quantity: 1 }],
      }),
    ).toMatchObject([
      { requirement: "cpu-power", status: "conflict" },
      { requirement: "power-requirements", status: "unverified" },
    ]);
  });

  it("conta conectores e cabos distintos separadamente", () => {
    expect(
      checkPowerConnections({
        ...supply([cable("gpu", "pcie-8", "pcie-8")]),
        items: [item("gpu", "pcie-8", { connectors: 2, distinctCables: true })],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "conflict" }]);
    expect(
      checkPowerConnections({
        ...supply([cable("sata", "sata-power")]),
        items: [item("disk", "sata-power", { units: 2 })],
      }),
    ).toMatchObject([{ requirement: "sata-power", status: "conflict" }]);
  });

  it("procura alternativas sem depender da ordem das peças ou dos cabos", () => {
    const cables = [
      cable("first", "pcie-8", "pcie-8"),
      cable("second", "pcie-8"),
    ];
    const items = [
      item("first-gpu", "pcie-8"),
      item("other-gpu", "pcie-8", { connectors: 2, distinctCables: true }),
    ];
    for (const orderedCables of [cables, cables.slice().reverse()]) {
      for (const orderedItems of [items, items.slice().reverse()]) {
        expect(
          checkPowerConnections({
            ...supply(orderedCables),
            items: orderedItems,
          }),
        ).toMatchObject([{ requirement: "gpu-power", status: "satisfied" }]);
      }
    }
  });

  it("consome as duas entradas físicas do adaptador em cabos separados", () => {
    const first = cable("first", "pcie-8");
    const second = cable("second", "pcie-8");
    const gpu = item("gpu", "12v-2x6");
    expect(
      checkPowerConnections({
        ...supply([first, second], [graphicsAdapter]),
        items: [gpu],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "satisfied" }]);
    expect(
      checkPowerConnections({
        ...supply(
          [cable("daisy-chain", "pcie-8", "pcie-8")],
          [graphicsAdapter],
        ),
        items: [gpu],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "conflict" }]);
    expect(
      checkPowerConnections({
        ...supply([first, second], [graphicsAdapter]),
        items: [gpu, item("second-gpu", "pcie-8")],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "conflict" }]);
  });

  it("reserva cada adaptador uma única vez e apenas para os modelos documentados", () => {
    const inventory = supply(
      [
        cable("first", "pcie-8"),
        cable("second", "pcie-8"),
        cable("third", "pcie-8"),
        cable("fourth", "pcie-8"),
      ],
      [graphicsAdapter],
    );
    expect(
      checkPowerConnections({
        ...inventory,
        items: [item("other-gpu", "12v-2x6")],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "conflict" }]);
    expect(
      checkPowerConnections({
        ...inventory,
        items: [item("gpu", "12v-2x6", { units: 2 })],
      }),
    ).toMatchObject([{ requirement: "gpu-power", status: "conflict" }]);
  });

  it("reserva cabos distintos também entre padrões diferentes da mesma placa", () => {
    const gpu = item("gpu", "pcie-8", { distinctCables: true });
    gpu.requirements.connectors.push({
      standard: "pcie-6",
      quantity: 1,
      distinctCables: true,
    });
    expect(
      checkPowerConnections({
        ...supply([cable("dual", "pcie-8", "pcie-6")]),
        items: [gpu],
      }),
    ).toMatchObject([{ status: "conflict" }]);
  });

  it("detecta quando duas famílias dependem do mesmo conector físico", () => {
    const sataAdapter: Adapter = {
      id: "documented-sata-adapter",
      source: graphicsAdapter.source,
      supportedModelIds: ["disk"],
      inputs: [{ standard: "pcie-8", quantity: 1 }],
      output: "sata-power",
    };
    const results = checkPowerConnections({
      ...supply([cable("gpu", "pcie-8")], [sataAdapter]),
      items: [
        item("disk", "sata-power"),
        item("gpu", "pcie-8"),
        item("cpu", "eps-8"),
      ],
    });
    expect(
      results
        .filter((result) => result.status === "conflict")
        .map((result) => result.requirement),
    ).toEqual(["cpu-power", "shared-power-connections"]);
    expect(
      results.find(
        ({ requirement }) => requirement === "shared-power-connections",
      ),
    ).toMatchObject({ status: "conflict" });
  });

  it("aceita ausência documentada de alimentação externa para um dispositivo M.2", () => {
    expect(
      checkPowerConnections({
        ...supply([]),
        items: [
          {
            modelId: "m2",
            quantity: 2,
            requirements: powerRequirementsSchema.parse({
              source,
              connectors: [],
            }),
          },
        ],
      }),
    ).toEqual([]);
  });
});

describe("contratos de alimentação", () => {
  it("exige fonte técnica e padrões declarados", () => {
    expect(powerRequirementsSchema.safeParse({ connectors: [] }).success).toBe(
      false,
    );
    expect(
      powerRequirementsSchema.safeParse({
        source,
        connectors: [{ standard: "8-pin", quantity: 1 }],
      }).success,
    ).toBe(false);
    expect(
      powerInventorySchema.safeParse({
        source,
        cables: [],
        adapters: [{ ...graphicsAdapter, source: undefined }],
      }).success,
    ).toBe(false);
  });

  it("rejeita conector duplicado em cabos diferentes", () => {
    const connectors = cable("first", "pcie-8").connectors;
    expect(
      powerInventorySchema.safeParse({
        source,
        cables: [
          { id: "first", connectors },
          { id: "other", connectors },
        ],
      }).success,
    ).toBe(false);
  });
});
it("não enumera entradas de adaptador de outro modelo", () => {
  const adapter: Adapter = {
    ...graphicsAdapter,
    inputs: [{ standard: "pcie-8", quantity: 10 }],
    supportedModelIds: ["other"],
  };
  const cables = Array.from({ length: 20 }, (_, i) =>
    cable(String(i), "pcie-8"),
  );
  expect(
    checkPowerConnections({
      ...supply(cables, [adapter]),
      items: [item("gpu", "12v-2x6")],
    }),
  ).toMatchObject([{ status: "conflict" }]);
});
it("identifica a GPU sem entrada antes de permutar discos em portas equivalentes", () => {
  const cables = Array.from({ length: 16 }, (_, i) =>
    cable(String(i), "sata-power"),
  );
  const disks = Array.from({ length: 8 }, (_, i) =>
    item("disk-" + i, "sata-power"),
  );
  const checks = checkPowerConnections({
    ...supply(cables),
    items: [...disks, item("gpu", "12v-2x6")],
  });
  expect(checks).toMatchObject([
    { requirement: "sata-power", status: "satisfied" },
    { requirement: "gpu-power", status: "conflict" },
  ]);
});
