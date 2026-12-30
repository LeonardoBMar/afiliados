import { z } from "zod";

export const peripheralCategorySchema = z.enum([
  "mouse",
  "keyboard",
  "monitor",
  "headset",
  "mousepad",
  "headphones",
  "iem",
]);
export const accessoryCategorySchema = z.enum([
  "suporte",
  "thermal-paste",
  "cable",
  "adapter",
  "extension",
  "hub",
  "lighting",
  "organizer",
]);
export const otherCategorySchema = z.union([
  peripheralCategorySchema,
  accessoryCategorySchema,
  z.enum(["computador"]),
]);
