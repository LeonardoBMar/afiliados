import type {
  coolingTypeSchema,
  Model,
  otherCategorySchema,
  storageTypeSchema,
} from "./schemas";
import type { z } from "zod";

type Category =
  | Model["role"]
  | z.infer<typeof otherCategorySchema>
  | z.infer<typeof coolingTypeSchema>
  | z.infer<typeof storageTypeSchema>
  | "placa-de-video"
  | "accessory"
  | "configuration";
export const categoryLabels = {
  monitor: "Monitor",
  headset: "Headset",
  mousepad: "Mousepad",
  memory: "RAM",
  mouse: "Mouse",
  ssd: "SSD",
  hdd: "HD",
  cpu: "Processador",
  graphics: "GPU",
  "placa-de-video": "GPU",
  case: "Gabinete",
  motherboard: "Placa-mãe",
  powerSupply: "Fonte",
  fan: "Ventoinha",
  "liquid-cooler": "Water cooler",
  "air-cooler": "Air cooler",
  storage: "Armazenamento",
  cooling: "Refrigeração",
  accessory: "Acessórios",
  configuration: "Configurações",
  keyboard: "Teclado",
  computador: "PC montado",
  suporte: "Suporte",
} satisfies Record<Category, string>;

export const fullCategoryLabels = {
  ...categoryLabels,
  graphics: "Placa de vídeo",
  memory: "Memória",
};

export function isCategory(value: string): value is Category {
  return Object.hasOwn(categoryLabels, value);
}
