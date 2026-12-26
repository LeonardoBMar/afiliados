import { gameLabels } from "@/features/catalog/profile-labels";
import type { GuidedRequest, Priority } from "@/features/catalog/schemas";

export const guidedPriorities = {
  fluidez: "Mais FPS",
  qualidade: "Melhor imagem",
} satisfies Record<Priority, string>;

export const workloadLabels = {
  cotidiano: "Uso cotidiano",
  multitarefa: "Multitarefa",
};

export function guidedProfileLabel(request: GuidedRequest) {
  if (request.purpose === "study-work") return workloadLabels[request.workload];
  return `${gameLabels[request.game]} · ${guidedPriorities[request.priority]} · ${request.resolution}`;
}
