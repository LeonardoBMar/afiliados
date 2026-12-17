export function directStore(id: string, name: string) {
  return {
    id,
    name,
    sellers: [{ id: "direct", name, status: "approved" as const }],
  };
}
