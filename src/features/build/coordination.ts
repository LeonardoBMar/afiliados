import { createBuildEditor } from "./operations";
import type { Build } from "./schemas";
export type Context = Parameters<typeof createBuildEditor>[0];
type Editor = ReturnType<typeof createBuildEditor>;
export type Command = Parameters<Editor>[1];
type Conflict = { status: "conflict"; build: Build };
export type Transaction = <T extends { status: string; build: Build }>(
  plan: (current: Build) => T,
  command?: Command,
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
function changedTarget(base: Build, current: Build, command: Command) {
  if (!("modelId" in command)) return false;
  const item = (build: Build) =>
    build.items.find((row) => row.modelId === command.modelId);
  return JSON.stringify(item(base)) !== JSON.stringify(item(current));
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
      review = false,
    ): Promise<Response> => {
      const command = structuredClone(input);
      function wrap(result: Result): Response {
        if (result.status === "applied")
          return { ...result, undo: () => transaction(result.undo) };
        if (result.status !== "confirmation") return result;
        return {
          ...result,
          decide: async (decision) =>
            transaction((current) => {
              const next = result.decide(current, decision);
              if (next.status === "cancelled") return next;
              return wrap(
                next.status === "stale" ? edit(current, command, true) : next,
              );
            }, command),
        };
      }
      return transaction(
        (current) =>
          wrap(
            edit(
              current,
              command,
              review || changedTarget(base, current, command),
            ),
          ),
        command,
      );
    };
  };
}
