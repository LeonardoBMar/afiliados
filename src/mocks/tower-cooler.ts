import { coolerSpecs } from "./catalog-specifications";
import { offer } from "./stores";
import type { Catalog } from "@/features/catalog/schemas";
export function towerCooler(): Extract<
  Catalog["models"][number],
  { role: "cooling" }
> {
  return {
    id: "cooling",
    familyId: "series-cooling",
    technical: coolerSpecs,
    status: "published",
    name: "Cooler Torre G · 120 mm",
    role: "cooling",
    subcategory: "air-cooler",
    included: [],
    specifications: {
      summary: "Refrigeração a ar",
      detail: "Dissipador em torre com ventoinha de 120 mm.",
    },
  };
}
export function towerCoolerOffer() {
  return offer("cooling", 1, 9001);
}
