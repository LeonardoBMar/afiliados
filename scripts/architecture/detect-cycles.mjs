import { isBlockedContractTarget, PURE_CONTRACT } from "./boundary-rules.mjs";

function cycleKey(cycle) {
  return cycle.slice(0, -1).sort().join("|");
}

function recordCycle(cycle, seen, cycles) {
  const key = cycleKey(cycle);
  if (seen.has(key)) return;
  seen.add(key);
  cycles.push(cycle);
}

export function findCycles(adjacency) {
  const visitState = new Map();
  const cycles = [];
  const seen = new Set();
  const visit = (node, stack) => {
    visitState.set(node, 1);
    for (const next of [...(adjacency.get(node) ?? [])].sort()) {
      const nextState = visitState.get(next) ?? 0;
      if (nextState === 1)
        recordCycle([...stack.slice(stack.indexOf(next)), next], seen, cycles);
      else if (nextState === 0) visit(next, [...stack, next]);
    }
    visitState.set(node, 2);
  };
  for (const node of [...adjacency.keys()].sort())
    if (!visitState.get(node)) visit(node, [node]);
  return cycles;
}

export function collectCycleViolations(runtimeGraph, allGraph, scope) {
  const label = scope === "file" ? "arquivos" : "features";
  const fileOf = (node) => (scope === "file" ? node : `src/features/${node}`);
  const runtimeCycles = findCycles(runtimeGraph);
  const runtimeKeys = new Set(runtimeCycles.map(cycleKey));
  const toViolation = (mode, cycle) => ({
    rule: `${mode}-${scope}-cycle`,
    file: fileOf(cycle[0]),
    line: 1,
    mode,
    syntax: "cycle",
    target: cycle.join(" -> "),
    message: `Ciclo de ${mode === "runtime" ? "execução" : "tipos"} entre ${label}: ${cycle.join(" -> ")}.`,
  });
  return [
    ...runtimeCycles.map((cycle) => toViolation("runtime", cycle)),
    ...findCycles(allGraph)
      .filter((cycle) => !runtimeKeys.has(cycleKey(cycle)))
      .map((cycle) => toViolation("type", cycle)),
  ];
}

export function contractPaths(files, graph) {
  const paths = new Map();
  for (const file of files) {
    if (PURE_CONTRACT.test(file) || file.startsWith("src/features/catalog/"))
      paths.set(file, file);
  }
  // A iteração de Map inclui as novas entradas. Visite cada módulo uma única vez.
  for (const [file, chain] of paths) {
    for (const target of graph.get(file) ?? []) {
      if (!paths.has(target) && !isBlockedContractTarget(target))
        paths.set(target, `${chain} -> ${target}`);
    }
  }
  return paths;
}
