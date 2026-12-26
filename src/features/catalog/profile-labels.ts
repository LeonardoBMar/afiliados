import type { Game, Priority, UsageProfile } from "./schemas";

export const gameLabels = {
  cs2: "CS2",
  valorant: "Valorant",
} satisfies Record<Game, string>;

export const priorityLabels = {
  fluidez: "Fluidez",
  qualidade: "Qualidade de imagem",
} satisfies Record<Priority, string>;

export const guidedPriorities = {
  fluidez: "Mais FPS",
  qualidade: "Melhor imagem",
} satisfies Record<Priority, string>;

export function profileLabel(profile: UsageProfile) {
  return profile.purpose === "study-work"
    ? `Estudo e trabalho · ${profile.workload}`
    : `${gameLabels[profile.game]} · ${profile.resolution} · ${guidedPriorities[profile.priority]}`;
}
