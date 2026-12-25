import { z } from "zod";
import { hasUniqueValues } from "@/lib/unique-values";
import { outcome } from "./physical-requirements";
import { technicalSourceSchema } from "./specifications";

const id = z.string().trim().min(1);
const families = {
  "atx-20": "motherboard-power",
  "atx-24": "motherboard-power",
  "eps-4": "cpu-power",
  "eps-8": "cpu-power",
  "pcie-6": "gpu-power",
  "pcie-8": "gpu-power",
  "12vhpwr": "gpu-power",
  "12v-2x6": "gpu-power",
  "sata-power": "sata-power",
} as const;
const standard = z.enum([
  "atx-20",
  "atx-24",
  "eps-4",
  "eps-8",
  "pcie-6",
  "pcie-8",
  "12vhpwr",
  "12v-2x6",
  "sata-power",
]);
const demand = z.strictObject({
  standard,
  quantity: z.int().positive(),
  distinctCables: z.boolean().optional(),
});
const demands = z
  .array(demand)
  .refine(
    (rows) => hasUniqueValues(rows.map((row) => row.standard)),
    "Padrão de alimentação duplicado",
  );

export const powerRequirementsSchema = z.strictObject({
  source: technicalSourceSchema,
  connectors: demands,
});

const cable = z.strictObject({
  id,
  connectors: z.array(z.strictObject({ id, standard })).min(1),
});
const adapter = z.strictObject({
  id,
  source: technicalSourceSchema,
  supportedModelIds: z.array(id).min(1).refine(hasUniqueValues),
  inputs: demands.refine((rows) => rows.length > 0),
  output: standard,
});

export const powerInventorySchema = z
  .strictObject({
    source: technicalSourceSchema,
    cables: z.array(cable),
    adapters: z.array(adapter).optional(),
  })
  .refine(
    ({ cables }) => hasUniqueValues(cables.map((row) => row.id)),
    "Identificador de cabo duplicado",
  )
  .refine(
    ({ cables }) =>
      hasUniqueValues(
        cables.flatMap((row) => row.connectors.map((port) => port.id)),
      ),
    "Identificador de conector duplicado",
  )
  .refine(
    ({ adapters }) => hasUniqueValues(adapters?.map((row) => row.id) ?? []),
    "Identificador de adaptador duplicado",
  );

type Inventory = z.infer<typeof powerInventorySchema>;
type Requirements = z.infer<typeof powerRequirementsSchema>;
type Demand = z.infer<typeof demand>;
type Standard = Demand["standard"];
type Family = (typeof families)[Standard];
type Item = { modelId: string; quantity: number; requirements?: Requirements };
type Selection = { supplyId?: string; inventory?: Inventory; items: Item[] };
type Port = { id: string; standard: Standard; cableId: string };
type Path = { ports: Port[]; adapterId?: string };
type Row = { item: Item; demand: Demand };
type Request = { options: Path[]; separate?: object };
type Reservation = { path: Path; separate?: object };

function expandRequests(
  demand: Demand,
  options: Path[],
  units: number,
): Request[] {
  // Reservas equivalentes compartilham a mesma solicitação para evitar permutações.
  const shared = { options };
  return Array.from({ length: units }, () => {
    const request = demand.distinctCables ? { options, separate: {} } : shared;
    return Array<Request>(demand.quantity).fill(request);
  }).flat();
}

function canReserve(
  { ports, adapterId }: Path,
  { path, separate }: Reservation,
  group?: object,
) {
  if (adapterId && adapterId === path.adapterId) return false;
  return ports.every((port) =>
    path.ports.every(
      (used) =>
        port.id !== used.id &&
        (!group || separate !== group || port.cableId !== used.cableId),
    ),
  );
}

function* reserve(
  requests: Request[],
  position = 0,
  reservations: Reservation[] = [],
  firstOption = 0,
): Generator<Reservation[]> {
  const request = requests[position];
  if (!request) {
    yield reservations.slice();
    return;
  }
  const next = requests[position + 1];
  const interchangeable = next === request;
  for (const [index, path] of request.options.entries()) {
    if (index < firstOption) continue;
    if (!reservations.every((used) => canReserve(path, used, request.separate)))
      continue;
    reservations.push({ path, separate: request.separate });
    yield* reserve(
      requests,
      position + 1,
      reservations,
      interchangeable ? index + 1 : 0,
    );
    reservations.pop();
  }
}

function adapterPaths(entry: z.infer<typeof adapter>, ports: Port[]): Path[] {
  const inputs = entry.inputs.flatMap((demand) => {
    const matching = ports.filter((port) => port.standard === demand.standard);
    if (demand.quantity > matching.length) return [{ options: [] }];
    return expandRequests(
      demand,
      matching.map((port) => ({ ports: [port] })),
      1,
    );
  });
  const combinations = new Map<string, Path>();
  for (const reservations of reserve(inputs)) {
    const used = reservations.flatMap(({ path }) => path.ports);
    const key = JSON.stringify(used.map((port) => port.id).sort());
    combinations.set(key, { ports: used, adapterId: entry.id });
  }
  return [...combinations.values()];
}

function connectionOptions(inventory: Inventory) {
  const ports = inventory.cables.flatMap(({ id: cableId, connectors }) =>
    connectors.map((port) => ({ ...port, cableId })),
  );
  const adapters = (inventory.adapters ?? []).map((entry) => ({
    entry,
    paths: adapterPaths(entry, ports),
  }));
  return {
    portCount: ports.length,
    forModel(modelId: string, standard: Standard) {
      const direct = ports.filter((port) => port.standard === standard);
      const converted = adapters
        .filter(
          ({ entry }) =>
            entry.output === standard &&
            entry.supportedModelIds.includes(modelId),
        )
        .flatMap(({ paths }) => paths);
      return [...direct.map((port) => ({ ports: [port] })), ...converted];
    },
  };
}

function canConnect(
  rows: Row[],
  options: ReturnType<typeof connectionOptions>,
) {
  const total = rows.reduce(
    (sum, { item, demand }) => sum + item.quantity * demand.quantity,
    0,
  );
  if (total > options.portCount) return false;
  const requests = rows.flatMap(({ item, demand }) =>
    expandRequests(
      demand,
      options.forModel(item.modelId, demand.standard),
      item.quantity,
    ),
  );
  if (requests.some(({ options }) => options.length === 0)) return false;
  requests.sort((left, right) => left.options.length - right.options.length);
  return reserve(requests).next().done === false;
}

type Requirement = Family | "power-requirements" | "shared-power-connections";

function verification(
  requirement: Requirement,
  { supplyId, inventory }: Selection,
  items: Item[],
  matches?: boolean,
) {
  return {
    requirement,
    modelIds: [
      ...new Set([
        ...(supplyId ? [supplyId] : []),
        ...items.map(({ modelId }) => modelId),
      ]),
    ],
    evidence: {
      inventory,
      items: items.map(({ modelId, quantity, requirements }) => ({
        modelId,
        quantity,
        requirements,
      })),
    },
    ...outcome(!!supplyId, matches),
  };
}

export function checkPowerConnections(selection: Selection) {
  const { supplyId, inventory, items } = selection;
  const rows = items.flatMap((item) =>
    (item.requirements?.connectors ?? []).map((demand) => ({ item, demand })),
  );
  const groups = Map.groupBy(rows, ({ demand }) => families[demand.standard]);
  const options =
    supplyId && inventory ? connectionOptions(inventory) : undefined;
  const together = options && canConnect(rows, options);
  const results = [...groups].map(([family, group]) =>
    verification(
      family,
      selection,
      [...new Set(group.map(({ item }) => item))],
      together || (options && canConnect(group, options)),
    ),
  );
  for (const item of items) {
    if (!item.requirements)
      results.push(verification("power-requirements", selection, [item]));
  }
  if (
    together === false &&
    results.every(({ status }) => status !== "conflict")
  ) {
    results.push(
      verification("shared-power-connections", selection, items, false),
    );
  }
  return results;
}
