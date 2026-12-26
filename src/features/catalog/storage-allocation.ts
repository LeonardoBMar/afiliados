// Cada linha representa uma unidade física e contém apenas os recursos elegíveis.
type Resource = { id: string; disables?: string[] };

export function matchExclusive(choices: Resource[][]) {
  const owners = new Map<string, number>();
  const assigned = new Map<number, Resource>();
  function place(unit: number, seen: Set<string>): boolean {
    const options = choices[unit] ?? [];
    for (const option of options) {
      if (seen.has(option.id)) continue;
      seen.add(option.id);
      const owner = owners.get(option.id);
      if (owner !== undefined && !place(owner, seen)) continue;
      owners.set(option.id, unit);
      assigned.set(unit, option);
      return true;
    }
    return false;
  }
  // Prioridade estável à primeira unidade quando há várias distribuições possíveis.
  for (let unit = choices.length - 1; unit >= 0; unit--) {
    if (!place(unit, new Set())) return;
  }
  return assigned;
}

// Se o par não pode coexistir, mude a unidade de porta ou libere a porta bloqueada.
export function allocateStorage(
  choices: Resource[][],
): Map<number, Resource> | undefined {
  const result = matchExclusive(choices);
  if (!result) return;
  const used = new Set([...result.values()].map((item) => item.id));
  for (const port of result.values()) {
    const blocked = port.disables?.find((id) => used.has(id));
    if (blocked)
      return (
        allocateStorage(
          choices.map((options) =>
            options.filter((option) => !option.disables?.includes(blocked)),
          ),
        ) ??
        allocateStorage(
          choices.map((options) =>
            options.filter((option) => option.id !== blocked),
          ),
        )
      );
  }
  return result;
}
