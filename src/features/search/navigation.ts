export function searchUrl(query: string, item?: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (item) params.set("item", item);
  return params.size ? "/busca?" + params.toString() : "/busca";
}
