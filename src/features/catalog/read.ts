import { z } from "zod";
import { catalogSchema } from "./schemas";

export type CatalogSource = {
  load: () => Promise<unknown>;
  clock: () => Date;
};

export class CatalogReadError extends Error {}

export async function readCatalog({ load, clock }: CatalogSource) {
  let response: unknown;
  try {
    response = await load();
  } catch (error: unknown) {
    throw new CatalogReadError(
      error instanceof Error ? error.message : "Falha na leitura do catálogo.",
      { cause: error },
    );
  }
  const catalog = catalogSchema.parse(response);
  const now = z.date().parse(clock()).getTime();
  return { catalog, now };
}
