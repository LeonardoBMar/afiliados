import { z } from "zod";
import { desktopConnectivityValues } from "@/features/catalog/desktop-connectivity";
import { discoverDesktop } from "@/features/catalog/desktop-discovery";
import { assemblyLabels } from "@/features/catalog/desktop-labels";
import { desktopListingSchema } from "@/features/catalog/desktop-offer-conditions";
import { sellerFacetKey } from "@/features/catalog/present-offer";
import { productCatalogSchema } from "@/features/catalog/products";
import { hasUniqueValues } from "@/lib/unique-values";
import type { SearchCandidate } from "./facets";
import type { ResultItem } from "./result-schemas";
import type { DesktopOperatingSystem } from "@/features/catalog/desktop-offer-conditions";
import type { Game, Offer } from "@/features/catalog/schemas";

export const desktopSearchSchema = productCatalogSchema
  .safeExtend({
    desktopModels: productCatalogSchema.shape.models.optional(),
    desktops: z.array(desktopListingSchema).optional(),
  })
  .refine(
    ({ models, desktopModels }) =>
      !desktopModels?.length ||
      hasUniqueValues([...models, ...desktopModels].map(({ id }) => id)),
    { path: ["desktopModels"], message: "Identificador duplicado" },
  );

type DesktopData = z.infer<typeof desktopSearchSchema>;

export function desktopCandidates(
  data: DesktopData,
  item: ResultItem,
  now: number,
  game?: Game,
): { item: SearchCandidate; offer?: Offer }[] {
  const found = searchDesktop(data, item.id, now);
  if (!found || (game && !found.games.includes(game))) return [];
  const desktopFacets = {
    ...found.attributes,
    conectividade: desktopConnectivityValues(found.revision),
  };
  const base = withDesktopAttributes(item, desktopFacets);
  if (!found.offers.length) return [{ item: base }];
  return found.offers.map(({ condition, offer, seller }) => {
    const { assembly, operatingSystem, source } = condition;
    const system = systemLabel(operatingSystem);
    return {
      offer,
      item: {
        ...base,
        desktopFacets: { ...desktopFacets, vendedor: [sellerFacetKey(offer)] },
        desktopStore: offer.storeId,
        attributes: {
          ...base.attributes,
          vendedor: [
            seller.name,
            data.stores.find((store) => store.id === offer.storeId)?.name,
          ].join(" · "),
          montagem: source ? assemblyLabels[assembly.status] : undefined,
          sistema: source ? system : undefined,
        },
      },
    };
  });
}
function systemLabel(os: DesktopOperatingSystem) {
  if (os.installed === "present") return os.name;
  if (os.installed === "absent") return "Sem sistema";
}
function withDesktopAttributes(
  item: ResultItem,
  desktopFacets: NonNullable<SearchCandidate["desktopFacets"]>,
) {
  const attributes = { ...item.attributes };
  for (const key of ["cpu", "gpu", "ram", "armazenamento"] as const) {
    const values = desktopFacets[key];
    if (values?.length) attributes[key] = values.join(" · ");
  }
  return { ...item, attributes, desktopFacets };
}

export function searchDesktop(data: DesktopData, modelId: string, now: number) {
  const listings = data.desktops?.filter(
    (entry) =>
      entry.revision.desktopId === modelId &&
      entry.revision.status === "published",
  );
  if (listings?.length !== 1 || !listings[0]) return;
  const { revision, conditions, baseline } = listings[0];
  const catalog = {
    ...data,
    models: [...data.models, ...(data.desktopModels ?? [])],
  };
  const result = discoverDesktop({
    catalog,
    revision,
    conditions,
    now,
    baseline,
  });
  return result && { ...result, revision };
}
