import { createBuildEditor } from "./operations";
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
  if (!("modelId" in command)) return false;
  const { modelId } = command;
  function item(build: Build) {
    return build.items.find((row) => row.modelId === modelId);
  }
  return !sameSnapshot(item(base), item(current));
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
      const resuming = forceConfirmation ? input : undefined;
      function replan(current: Build) {
        if (
          command.type === "replace" &&
          !current.items.some((row) => row.modelId === command.modelId)
        )
          return edit(current, { type: "select", item: command.item }, true);
        return edit(current, command, true);
      }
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
                return wrap(next.status === "stale" ? replan(current) : next);
              },
              command,
              resuming,
            );
          },
        };
      }
      return transaction(
        (current) =>
          wrap(
            forceConfirmation || changedTarget(base, current, command)
              ? replan(current)
              : edit(current, command),
          ),
        command,
        resuming,
      );
    };
  };
}
