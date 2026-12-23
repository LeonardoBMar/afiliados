import { catalogSchema } from "@/features/catalog/schemas";
import { createCatalog } from "./catalog";
import { dataSheet } from "./catalog-specifications";
import { offer } from "./stores";
import type { ProductCatalog } from "@/features/catalog/products";

export function createStorageVariantCatalog() {
  const catalog = createCatalog("single");
  addStorageVariant(catalog, "SSD Nova");
  return catalogSchema.parse(catalog);
}

export function addStorageVariant(
  catalog: ProductCatalog,
  sharedName?: string,
) {
  const drive = catalog.models.find((model) => model.id === "storage");
  const listing = catalog.offers.find((row) => row.modelId === "storage");
  if (
    !drive ||
    !("role" in drive) ||
    drive.role !== "storage" ||
    drive.subcategory !== "ssd" ||
    !listing
  )
    throw new Error("SSD ou oferta ausente");
  if (sharedName) drive.name = sharedName;
  catalog.models.push({
    ...drive,
    name: sharedName ?? "SSD NVMe · 2 TB",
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
}
