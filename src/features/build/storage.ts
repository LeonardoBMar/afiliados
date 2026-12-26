import { recordSchema, restoreBuild } from "./stored-record";
import type { Command } from "./coordination";
import type { Build } from "./schemas";

const key = "kurotech:minha-build";
export { key as buildKey };
export type Disk = Pick<Storage, "getItem" | "setItem">;
type Write = { raw: string; revision: number; command?: Command };
function initial(access: () => Disk) {
  try {
    const disk = access();
    const raw = disk.getItem(key);
    const record = restoreBuild(raw);
    return { disk: record.recovery ? undefined : disk, raw, record };
  } catch {
    return { disk: undefined, raw: null, record: restoreBuild(null) };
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
function collided(last: Write, build: Build, notice?: string | null) {
  // A notificação pode descrever uma revisão que outra gravação já substituiu.
  return (
    build.editRevision <= last.revision ||
    (!!notice && restoreBuild(notice).build.editRevision === last.revision)
  );
}
function nextRecord(input: Build, command?: Command) {
  const build = recordSchema.parse(input);
  const raw = JSON.stringify(build);
  // A importação só pode ser repetida após nova consulta.
  const pending = command?.type === "import" ? undefined : command;
  return {
    build,
    write: { raw, revision: build.editRevision, command: pending },
  };
}
function persist(disk: Disk | undefined, raw: string | null, next: Write) {
  if (!disk) return { status: "memory" } as const;
  try {
    const race = compareWrite(disk, raw, next.raw);
    if (race) return { status: "conflict", actual: race.actual } as const;
    return { status: "written" } as const;
  } catch {
    return { status: "memory" } as const;
  }
}
export function connect(access: () => Disk) {
  let { disk, raw, record } = initial(access);
  let external = false;
  let last: Write | undefined;
  let pending: Command | undefined;

  function accept(value: string | null, notice?: string | null) {
    if (value === raw && (!notice || value === last?.raw)) return;
    external = true;
    raw = value;
    record = restoreBuild(raw);
    if (value === null) pending = last = undefined;
    else if (last && collided(last, record.build, notice)) {
      pending = last.command;
      last = undefined;
    }
    if (record.recovery) disk = undefined;
  }
  function reload(notice?: string | null) {
    try {
      if (disk) accept(disk.getItem(key), notice);
    } catch {
      disk = undefined;
    }
    return record.build;
  }
  function write(input: Build, command?: Command) {
    const { build, write: next } = nextRecord(input, command);
    const result = persist(disk, raw, next);
    if (result.status === "conflict") {
      accept(result.actual);
      pending = next.command;
      return false;
    }
    if (result.status === "written") {
      last = next;
      raw = next.raw;
    } else if (command?.type === "import") return false;
    else disk = undefined;
    record = { ...record, build };
    pending = undefined;
    return true;
  }
  return {
    implicitBase() {
      return external ? undefined : record.build;
    },
    reload,
    write,
    dismiss() {
      pending = undefined;
    },
    get build() {
      return record.build;
    },
    details() {
      return state(record, disk, pending);
    },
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
export function watchStorage(
  refresh: (notice: string | null) => Promise<void>,
) {
  function changed(event: StorageEvent) {
    if (event.key !== key && event.key !== null) return;
    void refresh(event.newValue);
  }
  if (typeof window !== "undefined")
    window.addEventListener("storage", changed);
  return () => {
    if (typeof window !== "undefined")
      window.removeEventListener("storage", changed);
  };
}
