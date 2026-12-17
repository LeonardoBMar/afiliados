import type { Game, Priority } from "./schemas";

export const gameLabels = {
  cs2: "CS2",
  valorant: "Valorant",
} satisfies Record<Game, string>;

export const priorityLabels = {
  fluidez: "Fluidez",
  qualidade: "Qualidade de imagem",
} satisfies Record<Priority, string>;
