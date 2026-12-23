import { z } from "zod";
import { notifyLocalData, searchesKey } from "@/lib/search-storage-keys";
import { parseSearchText } from "./normalize";
import { searchInputSchema } from "./result-schemas";
const term = searchInputSchema.min(1);
const limit = 5;
const historySchema = z.array(term).max(limit);
export function recentSnapshot() {
  try {
    return localStorage.getItem(searchesKey);
  } catch {
    return null;
  }
}
export function readRecent(raw = recentSnapshot()): string[] {
  try {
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
    notifyLocalData();
  } catch {
    // O envio da consulta independe do armazenamento.
  }
}
