import { z } from "zod";
import { catalogItemSchema, offerSchema } from "@/features/catalog/schemas";
import {
  buildItemSchema,
  buildSchema,
  countBuildModels,
  desktopRecommendationSchema,
  recommendationChanges,
  recommendationSchema,
} from "./schemas";
import type { BuildImpact } from "./build-impact";
export type { BuildImpact } from "./build-impact";
import type { Build, BuildItem } from "./schemas";
import type { Catalog } from "@/features/catalog/schemas";

const target = catalogItemSchema.pick({ modelId: true });
const commandSchema = z
  .discriminatedUnion("type", [
    recommendationSchema.extend({
      type: z.literal("import"),
      confirm: z.boolean(),
      exchange: z.literal(true).optional(),
    }),
    target.extend({ type: z.literal("remove") }),
    z.strictObject({ type: z.literal("clear") }),
    z.strictObject({
      type: z.literal("restore"),
      origin: buildSchema.shape.origin.unwrap(),
      items: buildSchema.shape.items.min(1),
    }),
    z.strictObject({
      type: z.literal("budget"),
      budgetCents: buildSchema.shape.budgetCents,
    }),
    z.strictObject({ type: z.enum(["add", "select"]), item: buildItemSchema }),
    target.extend({ type: z.literal("replace"), item: buildItemSchema }),
    catalogItemSchema.extend({ type: z.literal("quantity") }),
    target.extend({
      type: z.literal("offer"),
      offerId: offerSchema.shape.id.nullable(),
    }),
    target.extend({ type: z.literal("mode"), mode: z.enum(["buy", "reuse"]) }),
  ])
  .or(
    desktopRecommendationSchema.extend({
      type: z.literal("import"),
      confirm: z.literal(true),
      exchange: z.never().optional(),
    }),
  );
type Command = z.infer<typeof commandSchema>;
export type ImportCommand = Extract<Command, { type: "import" }>;
type Placement = Extract<Command, { item: BuildItem }>;
type Component = Catalog["models"][number];
const modelIdSchema = catalogItemSchema.shape.modelId.brand<"ModelId">();
type PositionSource = (
  id: z.infer<typeof modelIdSchema>,
) =>
  | { kind: Exclude<BuildItem["kind"], "component"> }
  | { role: Exclude<Component["role"], "cooling"> }
  | Pick<Extract<Component, { role: "cooling" }>, "role" | "subcategory">
  | undefined;
type Context = {
  clock: () => Date;
  modelFor: PositionSource;
  confirmQuantity?: boolean;
  assess?: (before: Build, after: Build) => BuildImpact;
};

function position(item: BuildItem, modelFor: PositionSource) {
  const model = modelFor(modelIdSchema.parse(item.modelId));
  if (!model) return;
  if (("kind" in model ? model.kind : "component") !== item.kind) return;
  return slotFor(model);
}

export function slotFor(model: NonNullable<ReturnType<PositionSource>>) {
  if ("kind" in model) return model.kind;
  if (model.role === "cooling" && model.subcategory === "fan") return "fan";
  return model.role;
}

export function exclusive(slot: ReturnType<typeof position>) {
  return (
    slot !== "memory" &&
    slot !== "storage" &&
    slot !== "fan" &&
    slot !== "peripheral" &&
    slot !== "accessory"
  );
}

function changesComposition(previous?: BuildItem, proposed?: BuildItem) {
  if (previous?.kind !== "component" && proposed?.kind !== "component")
    return false;
  return (
    previous?.modelId !== proposed?.modelId ||
    previous?.quantity !== proposed?.quantity
  );
}

function change(build: Build, previous?: BuildItem, proposed?: BuildItem) {
  const items = previous
    ? build.items.flatMap((row) => {
        if (row !== previous) return [row];
        return proposed ? [proposed] : [];
      })
    : [...build.items];
  if (!previous && proposed) items.push(proposed);
  return {
    status: "ready",
    next: { ...build, items },
    previous,
    proposed,
    compositionChanged: changesComposition(previous, proposed),
  } as const;
}

function eligibleTargets(
  build: Build,
  slot: NonNullable<ReturnType<typeof position>>,
  quantity: number,
  modelFor: PositionSource,
) {
  const single = exclusive(slot);
  if (single && quantity !== 1) return;
  const targets: BuildItem[] = [];
  for (const row of build.items) {
    const occupied = position(row, modelFor);
    if (!occupied && single) return;
    if (occupied === slot) targets.push(row);
  }
  if (single && targets.length > 1) return;
  return targets;
}

function place(build: Build, command: Placement, modelFor: PositionSource) {
  const { item } = command;
  const existing = build.items.find((row) => row.modelId === item.modelId);
  if (existing) {
    if (command.type === "replace" && command.modelId !== item.modelId)
      return { status: "invalid", build } as const;
    return { status: "existing", build, item: existing } as const;
  }
  const invalid = { status: "invalid", build } as const;
  const slot = position(item, modelFor);
  if (!slot) return invalid;
  const targets = eligibleTargets(build, slot, item.quantity, modelFor);
  if (!targets) return invalid;
  return chooseTarget(build, command, targets, exclusive(slot));
}

function chooseTarget(
  build: Build,
  command: Placement,
  targets: BuildItem[],
  single: boolean,
) {
  const { item } = command;
  if (command.type === "replace") {
    const previous = targets.find((row) => row.modelId === command.modelId);
    return previous
      ? change(build, previous, item)
      : ({ status: "invalid", build } as const);
  }
  if (single) return change(build, targets[0], item);
  if (command.type === "select" && targets.length)
    return { status: "choose", build, targets, proposed: item } as const;
  return change(build, undefined, item);
}

function validComponents(items: BuildItem[], modelFor: PositionSource) {
  const occupied = new Set<ReturnType<typeof slotFor>>();
  for (const item of items) {
    if (item.kind !== "component") return false;
    const model = modelFor(modelIdSchema.parse(item.modelId));
    // O catálogo reconfere a recomendação. O editor local conhece só os modelos atuais.
    if (!model) continue;
    if ("kind" in model) return false;
    const slot = slotFor(model);
    if (exclusive(slot) && (item.quantity !== 1 || occupied.has(slot)))
      return false;
    occupied.add(slot);
  }
  return true;
}

function applyRecommendation(
  build: Build,
  command: Extract<Command, { type: "restore" | "import" }>,
  modelFor: PositionSource,
) {
  const invalid = { status: "invalid", build } as const;
  if (command.type === "restore" && !sameOrigin(build.origin, command.origin))
    return invalid;
  if (!validComponents(command.items, modelFor)) return invalid;
  const { items, compositionChanged } = recommendationChanges(
    build,
    command.items,
  );
  if (!buildSchema.shape.items.safeParse(items).success) return invalid;
  const next = { ...build, items };
  if (command.type === "import") {
    next.origin = command.origin;
    next.profile = command.profile;
    next.budgetCents = command.budgetCents;
    if (!command.exchange && matches(next, JSON.stringify(build)))
      return { status: "unchanged", build } as const;
  }
  return {
    status: "ready",
    next,
    previous: undefined,
    proposed: undefined,
    compositionChanged,
  } as const;
}

function plan(build: Build, command: Command, modelFor: PositionSource) {
  if ("origin" in command) return applyRecommendation(build, command, modelFor);
  if (command.type === "budget") {
    if (command.budgetCents === build.budgetCents)
      return { status: "unchanged", build } as const;
    return {
      status: "ready" as const,
      previous: undefined,
      proposed: undefined,
      compositionChanged: false,
      next: { ...build, budgetCents: command.budgetCents },
    };
  }
  if (command.type === "clear")
    return {
      status: "ready",
      next: {
        formatVersion: build.formatVersion,
        editRevision: build.editRevision,
        items: [],
      } satisfies Build,
      compositionChanged: build.items.some((item) => item.kind === "component"),
      previous: undefined,
      proposed: undefined,
    } as const;
  if ("item" in command) return place(build, command, modelFor);
  const previous = build.items.find((row) => row.modelId === command.modelId);
  if (!previous) return { status: "invalid", build } as const;
  if (command.type === "remove") return change(build, previous);
  return editChoice(build, previous, command, modelFor);
}

function editChoice(
  build: Build,
  previous: BuildItem,
  command: Extract<Command, { type: "offer" | "quantity" | "mode" }>,
  modelFor: PositionSource,
) {
  const unchanged = { status: "unchanged", build } as const;
  const { modelId, kind, quantity, mode } = previous;
  switch (command.type) {
    case "quantity":
      if (command.quantity > 1 && exclusive(position(previous, modelFor)))
        return { status: "invalid", build } as const;
      return quantity === command.quantity
        ? unchanged
        : change(build, previous, {
            modelId,
            kind,
            mode,
            quantity: command.quantity,
          });
    case "mode":
      return mode === command.mode
        ? unchanged
        : change(build, previous, {
            modelId,
            kind,
            quantity,
            mode: command.mode,
          });
    case "offer":
      return changeOffer(build, previous, command.offerId);
  }
}

function changeOffer(
  build: Build,
  previous: BuildItem,
  offerId: string | null,
) {
  if (previous.mode !== "buy") return { status: "invalid", build } as const;
  const { offerId: current = null, ...item } = previous;
  if (current === offerId) return { status: "unchanged", build } as const;
  return change(
    build,
    previous,
    offerId === null ? item : { ...item, offerId },
  );
}

function commit(current: Build, next: Build, clock: Context["clock"]) {
  return buildSchema.parse({
    ...next,
    editRevision: current.editRevision + 1,
    updatedAt: clock().toISOString(),
  });
}

type Change = Extract<ReturnType<typeof plan>, { status: "ready" }>;

function matches(current: Build, snapshot: string) {
  // A mesma revisão pode representar escolhas diferentes em duas abas.
  return JSON.stringify(buildSchema.parse(current)) === snapshot;
}

function apply(
  build: Build,
  result: Change,
  impact: BuildImpact,
  clock: Context["clock"],
) {
  const next = commit(build, result.next, clock);
  const snapshot = JSON.stringify(next);
  return {
    status: "applied",
    build: next,
    impact,
    compositionChanged: result.compositionChanged,
    undo(current: Build) {
      if (!matches(current, snapshot))
        return { status: "stale", build: current } as const;
      if (current.editRevision === Number.MAX_SAFE_INTEGER)
        return { status: "invalid", build: current } as const;
      return {
        status: "undone",
        build: commit(current, build, clock),
      } as const;
    },
  } as const;
}

function needsConfirmation(
  result: Change,
  impact: BuildImpact,
  command: Command,
  confirmQuantity?: boolean,
) {
  const operation = command.type;
  if (operation === "quantity" && confirmQuantity) return true;
  if (operation === "import")
    return (
      command.exchange || command.confirm || impact.compatibility === "conflict"
    );
  if (operation === "budget") return false;
  const { previous, proposed } = result;
  if (!proposed) return !previous;
  return (
    impact.compatibility === "conflict" ||
    (previous !== undefined && previous.modelId !== proposed.modelId)
  );
}

export function createBuildEditor({
  clock,
  modelFor,
  assess,
  confirmQuantity,
}: Context) {
  return (current: Build, input: Command, forceConfirmation = false) => {
    const build = buildSchema.parse(current);
    const command = commandSchema.safeParse(input);
    if (!command.success) return { status: "invalid", build } as const;
    const result = plan(build, command.data, modelFor);
    if (result.status !== "ready") return result;
    if (build.editRevision === Number.MAX_SAFE_INTEGER)
      return { status: "invalid", build } as const;
    const { previous, proposed, compositionChanged } = result;
    const clearing = command.data.type === "clear";
    const impact: BuildImpact = clearing
      ? { compatibility: "unknown" }
      : (assess?.(build, result.next) ?? { compatibility: "unknown" });
    if (
      !forceConfirmation &&
      !needsConfirmation(result, impact, command.data, confirmQuantity)
    )
      return apply(build, result, impact, clock);
    const snapshot = JSON.stringify(build);
    return {
      status: "confirmation",
      operation: command.data.type,
      ...structuredClone({
        build,
        previous,
        proposed,
        proposedBuild: result.next,
      }),
      count: countBuildModels(build),
      impact,
      compositionChanged,
      decide(current: Build, decision: "cancel" | "confirm") {
        if (decision !== "confirm")
          return { status: "cancelled", build: current } as const;
        if (!matches(current, snapshot))
          return { status: "stale", build: current } as const;
        if (impact.exchange && matches(result.next, snapshot))
          return { status: "unchanged", build: current } as const;
        return apply(build, result, impact, clock);
      },
    } as const;
  };
}

function sameOrigin(
  left: Build["origin"],
  right: NonNullable<Build["origin"]>,
) {
  return (
    left?.id === right.id &&
    left.revision === right.revision &&
    left.kind === right.kind
  );
}
