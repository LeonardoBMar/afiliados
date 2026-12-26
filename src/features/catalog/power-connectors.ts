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
const standard = z.custom<keyof typeof families>(
  (value) => typeof value === "string" && Object.hasOwn(families, value),
);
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
type Request = { options: () => Iterable<Path>; distinctCableGroup?: string };
type Reservation = { path: Path; distinctCableGroup?: string };

function expandRequests(
  demand: Demand,
  options: () => Iterable<Path>,
  units: number,
  modelId: string,
): Request[] {
  // Reservas equivalentes compartilham a mesma solicitação para evitar permutações.
  const shared = { options };
  return Array.from({ length: units }, (_, index) => {
    const request = demand.distinctCables
      ? { options, distinctCableGroup: `${modelId}:${index}` }
      : shared;
    return Array<Request>(demand.quantity).fill(request);
  }).flat();
}

function canReserve(
  { ports, adapterId }: Path,
  { path, distinctCableGroup }: Reservation,
  group?: string,
) {
  if (adapterId && adapterId === path.adapterId) return false;
  return ports.every((port) =>
    path.ports.every(
      (used) =>
        port.id !== used.id &&
        (!group ||
          distinctCableGroup !== group ||
          port.cableId !== used.cableId),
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
  let index = -1;
  for (const path of request.options()) {
    index += 1;
    if (index < firstOption) continue;
    if (
      !reservations.every((used) =>
        canReserve(path, used, request.distinctCableGroup),
      )
    )
      continue;
    reservations.push({ path, distinctCableGroup: request.distinctCableGroup });
    yield* reserve(
      requests,
      position + 1,
      reservations,
      interchangeable ? index + 1 : 0,
    );
    reservations.pop();
  }
}

function* adapterPaths(
  entry: z.infer<typeof adapter>,
  ports: Port[],
): Generator<Path> {
  const inputs: Request[] = [];
  for (const demand of entry.inputs) {
    const matching = ports.filter((port) => port.standard === demand.standard);
    if (demand.quantity > matching.length) return;
    inputs.push(
      ...expandRequests(
        demand,
        () => matching.map((port) => ({ ports: [port] })),
        1,
        entry.id,
      ),
    );
  }
  for (const reservations of reserve(inputs)) {
    yield {
      ports: reservations.flatMap(({ path }) => path.ports),
      adapterId: entry.id,
    };
  }
}
function connectionOptions(inventory: Inventory) {
  const ports = inventory.cables.flatMap(({ id: cableId, connectors }) =>
    connectors.map((port) => ({ ...port, cableId })),
  );
  return {
    portCount: ports.length,
    direct: Map.groupBy(ports, (port) => port.standard),
    adapters: inventory.adapters ?? [],
    *forModel(modelId: string, standard: Standard): Generator<Path> {
      for (const port of ports)
        if (port.standard === standard) yield { ports: [port] };
      for (const adapter of inventory.adapters ?? []) {
        if (
          adapter.output === standard &&
          adapter.supportedModelIds.includes(modelId)
        )
          yield* adapterPaths(adapter, ports);
      }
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
  const groups = Map.groupBy(rows, (row) => row.demand.standard);
  for (const [standard, group] of groups) {
    const required = group.reduce(
      (sum, row) => sum + row.item.quantity * row.demand.quantity,
      0,
    );
    const available =
      (options.direct.get(standard)?.length ?? 0) +
      options.adapters.filter((adapter) => adapter.output === standard).length;
    if (required > available) return false;
  }
  if (
    rows.some(
      ({ item, demand }) =>
        options.forModel(item.modelId, demand.standard).next().done,
    )
  )
    return false;
  const requests = rows.flatMap(({ item, demand }) =>
    expandRequests(
      demand,
      () => options.forModel(item.modelId, demand.standard),
      item.quantity,
      item.modelId,
    ),
  );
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
  if (options && together === false) {
    const conflict = sharedConflict(rows, options, results, selection);
    if (conflict) results.push(conflict);
  }
  return results;
}
function sharedConflict(
  rows: Row[],
  options: ReturnType<typeof connectionOptions>,
  results: ReturnType<typeof verification>[],
  selection: Selection,
) {
  const feasible = new Set(
    results
      .filter((result) => result.status === "satisfied")
      .map((result) => result.requirement),
  );
  const remaining = rows.filter((row) =>
    feasible.has(families[row.demand.standard]),
  );
  if (
    feasible.size > 1 &&
    (remaining.length === rows.length || !canConnect(remaining, options))
  ) {
    return verification(
      "shared-power-connections",
      selection,
      [...new Set(remaining.map((row) => row.item))],
      false,
    );
  }
}
