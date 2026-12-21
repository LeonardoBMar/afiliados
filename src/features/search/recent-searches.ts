import { z } from "zod";
import { searchesKey } from "@/lib/search-storage-keys";
import { parseSearchText } from "./normalize";
import { searchInput } from "./result-schemas";
const term = searchInput.min(1);
const limit = 5;
const historySchema = z.array(term).max(limit);
export function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(searchesKey);
    if (!raw) return [];
    return historySchema.safeParse(JSON.parse(raw)).data ?? [];
  } catch {
    return [];
  }
}
export function rememberSearch(input: string) {
  const query = term.safeParse(input).data;
  if (!query) return;
  const key = parseSearchText(query).normalized;
  const others = readRecent().filter(
    (value) => parseSearchText(value).normalized !== key,
  );
  try {
    localStorage.setItem(
      searchesKey,
      JSON.stringify([query, ...others].slice(0, limit)),
    );
  } catch {
    // O envio da consulta independe do armazenamento.
  }
}
