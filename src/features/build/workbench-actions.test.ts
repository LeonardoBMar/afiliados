import { expect, it, vi } from "vitest";
import {
  readCandidateAssessments,
  readWorkbenchCompatibility,
} from "./actions";

vi.mock("server-only", () => ({}));
const runtime = vi.hoisted(() => ({ isDevelopment: true }));
vi.mock("@/lib/env/server", () => runtime);

function build(...ids: string[]) {
  return {
    formatVersion: 1,
    editRevision: 1,
    items: ids.map((modelId) => ({
      kind: "component",
      modelId,
      mode: "reuse",
      quantity: 1,
    })),
  };
}

it("reconhece vídeo utilizável e cooler adequado na Torre A sem expor ofertas", async () => {
  const tower = build(
    "cpu",
    "motherboard",
    "memory",
    "storage",
    "powerSupply",
    "case",
  );
  const result = await readWorkbenchCompatibility(tower);
  expect(result?.composition).toMatchObject({
    complete: true,
    integratedGraphics: true,
    includedCooling: true,
  });
  expect(JSON.stringify(result)).not.toContain("oferta-cpu");
});

it("conta um conflito para seis módulos em quatro slots da placa reaproveitada", async () => {
  const selection = build("motherboard");
  selection.items.push({
    modelId: "flux-d32",
    mode: "buy",
    kind: "component",
    quantity: 3,
  });
  const result = await readWorkbenchCompatibility(selection);
  selection.items.push({
    modelId: "removed-accessory",
    kind: "accessory",
    quantity: 1,
    mode: "buy",
  });
  expect((await readWorkbenchCompatibility(selection))?.summary).toMatchObject({
    conflicts: 1,
    partial: true,
  });
  expect(result?.summary.conflicts).toBe(1);
  expect(result?.evidence.slots).toMatchObject({ status: "conflict" });
});

it.each(["cpu-b", "cpu-c"])(
  "aceita o cooler de %s sem atribuir o vídeo da Torre A",
  async (id) => {
    const result = await readWorkbenchCompatibility(build(id, "motherboard"));
    expect(result?.composition).toMatchObject({
      integratedGraphics: false,
      includedCooling: true,
    });
  },
);

it("não presume inclusão para outro processador nem com a montagem vazia", async () => {
  for (const selection of [build("cpu-5600", "motherboard"), build()]) {
    const result = await readWorkbenchCompatibility(selection);
    expect(result?.composition).toMatchObject({
      complete: false,
      integratedGraphics: false,
      includedCooling: false,
    });
  }
});

it("não aceita modelo ausente, categoria forjada ou evidência vinda do navegador", async () => {
  await expect(
    readWorkbenchCompatibility(build("ausente")),
  ).resolves.toBeNull();
  await expect(
    readWorkbenchCompatibility(build("vector-m2")),
  ).resolves.toBeNull();
  await expect(
    readWorkbenchCompatibility({ ...build("cpu"), inclusions: {} }),
  ).resolves.toBeNull();
});

it("mantém as simulações fora de produção", async () => {
  runtime.isDevelopment = false;
  try {
    await expect(readWorkbenchCompatibility(build("cpu"))).resolves.toBeNull();
  } finally {
    runtime.isDevelopment = true;
  }
});
it("prioriza apenas evidência completa e relata o soquete nos dois sentidos", async () => {
  const result = await readCandidateAssessments(
    build("motherboard"),
    ["cpu-b", "cpu-c"],
    1,
  );
  expect(result?.["cpu-b"]).toMatchObject({
    status: "conflict",
    evidence: expect.stringMatching(/AM5.*AM4/),
  });
  expect(result?.["cpu-c"]?.status).not.toBe("compatible");
  expect(
    (await readCandidateAssessments(build("cpu-b"), ["motherboard"], 1))
      ?.motherboard?.status,
  ).toBe("conflict");
  expect(
    (await readCandidateAssessments(build("motherboard"), ["flux-d32"], 3))?.[
      "flux-d32"
    ]?.status,
  ).toBe("conflict");
});
