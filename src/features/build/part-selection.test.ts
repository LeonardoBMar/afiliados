import { expect, it } from "vitest";
import { planSelection, simulatedAssessment } from "./part-selection";
import type { Build } from "./schemas";
const build: Build = {
  formatVersion: 1,
  editRevision: 2,
  items: ["cpu", "motherboard"].map((modelId) => ({
    modelId,
    kind: "component",
    quantity: 1,
    mode: "buy",
  })),
};
it("avisa sobre AM5 × AM4 sem deduzir compatibilidade geral nem alterar a referência", () => {
  const conflict = simulatedAssessment(build, "cpu-b");
  expect(conflict.status).toBe("conflict");
  expect(conflict.evidence).toMatch(/AM5.*AM4/);
  expect(simulatedAssessment(build, "cpu-c").status).toBe("unknown");
  const proposal = planSelection(
    build,
    { role: "cpu", id: "cpu-b", quantity: 1, target: "cpu" },
    (id) => ({ role: id === "cpu" ? "cpu" : "motherboard" }),
    { assessment: conflict, clock: () => new Date("2026-01-01T00:00:00Z") },
  );
  expect(proposal.status).toBe("confirmation");
  if (proposal.status !== "confirmation") throw new Error();
  expect(proposal.impact.compatibility).toBe("conflict");
  expect(proposal.decide(build, "cancel").build).toEqual(build);
  expect(proposal.decide(build, "confirm").build.items[0]?.modelId).toBe(
    "cpu-b",
  );
  expect(build.items[0]?.modelId).toBe("cpu");
});

it("avisa também ao adicionar a placa depois da CPU", () => {
  const reference: Build = {
    ...build,
    items: [{ kind: "component", mode: "buy", quantity: 1, modelId: "cpu-b" }],
  };
  expect(simulatedAssessment(reference, "motherboard").status).toBe("conflict");
  expect(simulatedAssessment(reference, "storage").status).toBe("unknown");
});
it("seleciona o cooler adicional sem substituir a CPU", () => {
  const next = planSelection(
    build,
    { id: "cooling", role: "cooling", subcategory: "air-cooler", quantity: 1 },
    (id) => ({ role: id === "cpu" ? "cpu" : "motherboard" }),
    {
      assessment: { status: "unknown", evidence: "Sem avaliação" },
      clock: () => new Date(),
    },
  );
  expect(next.status).toBe("applied");
  expect(next.build.items.map((i) => i.modelId)).toEqual([
    "cpu",
    "motherboard",
    "cooling",
  ]);
});
