export type PageSearchParams = Record<string, string | string[] | undefined>;

export function toUrlSearchParams(values: PageSearchParams) {
  const params = new URLSearchParams();
  for (const [name, entries] of Object.entries(values)) {
    for (const entry of [entries].flat()) {
      if (entry !== undefined) params.append(name, entry);
    }
  }
  return params;
}
