import { z } from "zod";
import { catalogSchema } from "./schemas";
import { towerRequestSchema } from "./slices";
import type { CatalogRequest, TowerRequest } from "./slices";

export type CatalogSource = {
  load: (request?: CatalogRequest) => Promise<unknown>;
  clock: () => Date;
};

const sliceSchema = catalogSchema.safeExtend({
  noProfileEvidence: z.literal(true).optional(),
});
export class CatalogReadError extends Error {}

export async function readCatalog(
  { load, clock }: CatalogSource,
  input?: TowerRequest,
) {
  const request = towerRequestSchema.optional().parse(input);
  let response: unknown;
  try {
    response = await load(request);
  } catch (error: unknown) {
    throw new CatalogReadError(
      error instanceof Error ? error.message : "Falha na leitura do catálogo.",
      { cause: error },
    );
  }
  const catalog = sliceSchema.parse(response);
  const now = z.date().parse(clock()).getTime();
  return { catalog, now };
}
