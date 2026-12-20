export function searchUrl(query: string, item?: string, revision?: number) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (item) params.set("item", item);
  if (revision) params.set("revisao", String(revision));
  return params.size ? "/busca?" + params.toString() : "/busca";
}
