import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

// O webServer do Playwright pode liderar um novo grupo fora do grupo do npm.
export function ownedGroups(root, table) {
  const children = new Map();
  for (const row of table.trim().split("\n")) {
    const [pid, parent, group] = row.trim().split(/\s+/).map(Number);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push({ pid, group });
  }
  const tree = new Set([root]);
  const groups = new Set([root]);
  for (const parent of tree) {
    for (const { pid, group } of children.get(parent) ?? []) {
      tree.add(pid);
      if (pid === group) groups.add(group);
    }
  }
  return groups;
}

function signalGroup(pid, signal) {
  try {
    process.kill(-pid, signal);
  } catch (error) {
    if (error.code !== "ESRCH") console.error(error);
  }
}

export async function stopTree(child) {
  const { pid } = child;
  if (process.platform !== "win32") {
    const ps = spawnSync("ps", ["-A", "-o", "pid=,ppid=,pgid="], {
      encoding: "utf8",
    });
    if (ps.status !== 0) console.error(ps.error ?? ps.stderr);
    const groups = ownedGroups(pid, ps.stdout ?? "");
    for (const group of groups) signalGroup(group, "SIGINT");
    await delay(1000);
    for (const group of groups) signalGroup(group, "SIGKILL");
    return;
  }
  const stopped = spawnSync("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
    windowsHide: true,
    stdio: "inherit",
  });
  if (stopped.status !== 0) {
    console.error(
      stopped.error ?? "Falha ao encerrar a árvore do processo " + pid,
    );
    child.kill("SIGKILL");
  }
}
