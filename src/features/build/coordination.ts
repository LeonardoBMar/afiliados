import { createBuildEditor } from "./operations";
import { buildSchema } from "./schemas";
import type { Build } from "./schemas";
export type Context = Parameters<typeof createBuildEditor>[0];
type Editor = ReturnType<typeof createBuildEditor>;
export type Command = Parameters<Editor>[1];
type Conflict = { status: "conflict"; build: Build };
export type Transaction = <T extends { status: string; build: Build }>(
  plan: (current: Build) => T,
  command?: Command,
  resuming?: Command,
) => Promise<T | Conflict>;

type Result = ReturnType<Editor>;
type Confirmation = Extract<Result, { status: "confirmation" }>;
type Applied = Extract<Result, { status: "applied" }>;
type Response =
  | Conflict
  | Exclude<Result, Confirmation | Applied>
  | (Omit<Confirmation, "decide"> & {
      decide: (decision: "cancel" | "confirm") => Promise<Response>;
    })
  | (Omit<Applied, "undo"> & {
      undo: () => Promise<ReturnType<Applied["undo"]> | Conflict>;
    })
  | { status: "cancelled"; build: Build };
export function sameSnapshot<T>(a: T, b: T) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function changedTarget(base: Build, current: Build, command: Command) {
  if (command.type === "budget")
    return base.budgetCents !== current.budgetCents;
  if (!("modelId" in command)) return false;
  const { modelId } = command;
  function item(build: Build) {
    return build.items.find((row) => row.modelId === modelId);
  }
  return !sameSnapshot(item(base), item(current));
}
function replan(edit: Editor, current: Build, command: Command) {
  if (
    command.type === "replace" &&
    !current.items.some((row) => row.modelId === command.modelId)
  )
    return edit(current, { type: "select", item: command.item }, true);
  return edit(current, command, true);
}

export function coordinatedEditor(
  transaction: Transaction,
  active: () => Build,
) {
  return (context: Context) => {
    const edit = createBuildEditor(context);
    return async (
      input: Command,
      base = active(),
      forceConfirmation = false,
    ): Promise<Response> => {
      const command = structuredClone(input);
      const restoring = command.type === "restore";
      const resuming = forceConfirmation ? input : undefined;
      function wrap(result: Result): Response {
        if (result.status === "applied")
          return {
            ...result,
            undo() {
              return transaction(result.undo);
            },
          };
        if (result.status !== "confirmation") return result;
        return {
          ...result,
          async decide(decision) {
            return transaction(
              (current) => {
                const next = result.decide(current, decision);
                if (next.status === "cancelled") return next;
                if (restoring && next.status === "stale")
                  return { status: "conflict", build: current } as const;
                return wrap(
                  next.status === "stale"
                    ? replan(edit, current, command)
                    : next,
                );
              },
              // Uma nova tentativa de restauração exige reconferir a publicação e as ofertas.
              restoring ? undefined : command,
              resuming,
            );
          },
        };
      }
      return transaction(
        (current) => {
          if (restoring && !sameSnapshot(buildSchema.parse(base), current))
            return { status: "conflict", build: current } as const;
          return wrap(
            forceConfirmation || changedTarget(base, current, command)
              ? replan(edit, current, command)
              : edit(current, command),
          );
        },
        command,
        resuming,
      );
    };
  };
}
