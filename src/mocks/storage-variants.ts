import { catalogSchema } from "@/features/catalog/schemas";
import { createCatalog } from "./catalog";
import { dataSheet } from "./catalog-specifications";
import { offer } from "./stores";

export function createStorageVariantCatalog() {
  const catalog = createCatalog("single");
  const drive = catalog.models.find((model) => model.id === "storage");
  const listing = catalog.offers.find((row) => row.modelId === "storage");
  if (drive?.role !== "storage" || drive.subcategory !== "ssd" || !listing)
    throw new Error("SSD ou oferta ausente");
  drive.name = "SSD Nova";
  catalog.models.push({
    ...drive,
    id: "storage-2",
    capacityGb: 2000,
    capacitySource: dataSheet("storage-2"),
    technical: { protocol: { value: "NVMe", source: dataSheet("storage-2") } },
    specifications: { summary: "2 TB em formato M.2" },
  });
  catalog.offers.push({
    ...offer("storage-2", listing.quantity, listing.pixCents),
    id: "nova-2",
  });
  return catalogSchema.parse(catalog);
}
