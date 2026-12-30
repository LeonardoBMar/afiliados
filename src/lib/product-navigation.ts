import { z } from "zod";
import { recordSearchEvent } from "./search-metrics";
import { returnKey } from "./search-storage-keys";

export const returnIdSchema = z.uuid();

export function productUrl(
  modelId: string,
  scenario?: string,
  returnId?: string,
  offer?: { selection?: string; modelId?: string },
) {
  const params = new URLSearchParams();
  if (scenario) params.set("cenario", scenario);
  if (returnId) params.set("retorno", returnId);
  if (offer?.selection) {
    params.set("oferta", offer.selection);
    if (offer.modelId && offer.modelId !== modelId)
      params.set("modeloOferta", offer.modelId);
  }
  return `/produto/${encodeURIComponent(
    modelId,
  )}${params.size ? `?${params}` : ""}`;
}

const position = z.strictObject({
  id: z.string(),
  selected: z.array(z.string()).max(4).optional(),
  top: z.number().finite().optional(),
  url: z
    .string()
    .regex(/^\/(?:busca(?:\?[^#\s]*)?|perifericos)$/)
    .refine(
      (url) => !new URLSearchParams(url.slice("/busca".length)).has("item"),
    ),
  returnId: returnIdSchema.optional(),
});
type Position = z.infer<typeof position>;

export function productAnchor(modelId: string, revision = 0) {
  return `produto-${revision}-${encodeURIComponent(modelId)}`;
}
export function savePosition(value: Position) {
  try {
    sessionStorage.setItem(returnKey, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function readPosition() {
  try {
    return position.safeParse(
      JSON.parse(sessionStorage.getItem(returnKey) ?? "null"),
    ).data;
  } catch {
    return undefined;
  }
}
export function rememberProduct(
  modelId: string,
  url: string,
  card?: Pick<Position, "selected" | "top">,
  offerSelection?: string,
) {
  const returnId = crypto.randomUUID?.();
  const saved = savePosition({
    id: productAnchor(modelId),
    url,
    returnId,
    ...card,
  });
  recordSearchEvent("detail");
  return productUrl(modelId, undefined, saved ? returnId : undefined, {
    selection: offerSelection,
  });
}
export function productReturn(
  returnId: string | undefined,
  models: string[] | null,
) {
  if (!returnId) return;
  const saved = readPosition();
  if (
    saved?.returnId !== returnId ||
    // Sem resposta do catálogo, a família não está disponível para conferência.
    !/^produto-0-[^#\s]+$/.test(saved.id) ||
    (models !== null && !models.some((id) => productAnchor(id) === saved.id))
  )
    return;
  return `${saved.url}#${saved.id}`;
}
