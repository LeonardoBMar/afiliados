import { expect, it } from "vitest";
import { gameLabels, priorityLabels } from "./profile-labels";
import { gameSchema, prioritySchema } from "./schemas";

it("define rótulos canônicos para todos os jogos e prioridades do catálogo", () => {
  for (const game of gameSchema.options) {
    expect(gameLabels[game]).toBeTruthy();
  }
  for (const priority of prioritySchema.options) {
    expect(priorityLabels[priority]).toBeTruthy();
  }
  expect(gameLabels).toEqual({ cs2: "CS2", valorant: "Valorant" });
  expect(priorityLabels).toEqual({
    fluidez: "Fluidez",
    qualidade: "Qualidade de imagem",
  });
});
