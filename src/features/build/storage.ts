import { recordSchema, restoreBuild } from "./stored-record";
import type { Build } from "./schemas";
import type { Command } from "./coordination";

const key = "kurotech:minha-build";
export type Disk = Pick<Storage, "getItem" | "setItem">;
type Write = { revision: number; command?: Command };
function initial(access: () => Disk) {
  try {
    const disk = access();
    return { disk, raw: disk.getItem(key) };
  } catch {
    return { disk: undefined, raw: null };
  }
}

// Sem Web Locks, as duas leituras detectam divergências, mas não tornam a gravação atômica.
function compareWrite(disk: Disk, before: string | null, after: string) {
  const current = disk.getItem(key);
  if (current !== before) return { actual: current };
  disk.setItem(key, after);
  const actual = disk.getItem(key);
  if (actual !== after) return { actual };
}

function state(
  record: ReturnType<typeof restoreBuild>,
  disk: Disk | undefined,
  pending?: Command,
) {
  return {
    pending,
    recovery: record.recovery,
    lost: record.pending,
    warning: disk
      ? undefined
      : "Sua build ficará disponível apenas enquanto esta página estiver aberta",
  };
}
export function connect(access: () => Disk) {
  let { disk, raw } = initial(access);
  let last: Write | undefined;
  let pending: Command | undefined;

  let record = restoreBuild(raw);
  if (record.recovery) disk = undefined;

  function accept(value: string | null) {
    if (value === raw) return;
    raw = value;
    record = restoreBuild(raw);
    if (last && record.build.editRevision <= last.revision)
      pending = last.command;
    last = undefined;
    if (record.recovery) disk = undefined;
  }
  function reload() {
    try {
      if (disk) accept(disk.getItem(key));
    } catch {
      disk = undefined;
    }
    return record.build;
  }
  function write(input: Build, command?: Command) {
    const build = recordSchema.parse(input);
    const before = raw;
    const after = JSON.stringify(build);
    try {
      if (disk) {
        const race = compareWrite(disk, before, after);
        if (race) {
          accept(race.actual);
          pending = command;
          return false;
        }
        last = { revision: build.editRevision, command };
        raw = after;
      }
    } catch {
      disk = undefined;
    }
    record = { ...record, build };
    pending = undefined;
    return true;
  }
  return {
    reload,
    write,
    dismiss() {
      pending = undefined;
    },
    get build() {
      return record.build;
    },
    details: () => state(record, disk, pending),
  };
}
export async function exclusive<T>(action: () => T) {
  let entered = false;
  try {
    const locks = globalThis.navigator?.locks;
    if (locks)
      return await locks.request(key, () => {
        entered = true;
        return action();
      });
  } catch (error) {
    if (entered) throw error;
  }
  return action();
}
export function watchStorage(refresh: () => Promise<void>) {
  function changed(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return;
    void refresh();
  }
  if (typeof window !== "undefined")
    window.addEventListener("storage", changed);
  return () => {
    if (typeof window !== "undefined")
      window.removeEventListener("storage", changed);
  };
}
