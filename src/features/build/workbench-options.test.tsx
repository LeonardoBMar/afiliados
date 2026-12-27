// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { marketplace, offer } from "../../mocks/stores";
import { catalogClock } from "../../mocks/catalog-clock";
import { readBuildPrices } from "./pricing";
import { WorkbenchOptions } from "./workbench-options";
import type { Prices } from "./workbench-table";
import type { Build } from "./schemas";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const build: Build = {
  formatVersion: 1,
  editRevision: 2,
  budgetCents: 90000,
  profile: { purpose: "study-work", workload: "cotidiano" },
  items: [{ modelId: "ssd", kind: "component", mode: "buy", quantity: 2 }],
};
async function show(input: Build = build, evidence?: Prices["evidence"]) {
  const prices = await readBuildPrices(
    {
      clock: catalogClock,
      load: async () => ({
        models: [
          {
            id: "ssd",
            name: "Disco A https://loja.example/item?utm_source=teste",
            kind: "component",
            role: "storage",
            status: "published",
          },
        ],
        stores: [marketplace("loja-a", "Loja A", "Parceiro A")],
        offers: [offer("ssd", 2, 100000)],
      }),
    },
    input,
  );
  if (prices.status === "available") prices.evidence = evidence;
  const actions = { onBudget: vi.fn(), onClear: vi.fn(), onCheck: vi.fn() };
  render(
    <WorkbenchOptions
      snapshot={{ build: input, prices }}
      busy={false}
      {...actions}
    >
      <button>Restaurar</button>
    </WorkbenchOptions>,
  );
  fireEvent.click(screen.getByText("Mais opções"));
  return actions;
}
it("separa a revisão técnica da medição de FPS", async () => {
  const evidence = {
    id: "torre-a",
    revision: 2,
    name: "Torre A",
    hasProfile: true,
    hasBenchmark: false,
    benchmark: undefined,
  };
  await show(
    {
      ...build,
      profile: { game: "cs2", priority: "fluidez", resolution: "1080p" },
    },
    evidence,
  );
  expect(screen.getByText(/PC revisado.*Torre A.*Revisão 2/)).toBeTruthy();
  expect(screen.getByText(/FPS indisponível/)).toBeTruthy();
  cleanup();
  await show(
    { ...build, profile: undefined },
    { ...evidence, hasProfile: false },
  );
  expect(screen.queryByText(/PC revisado/)).toBeNull();
  cleanup();
  await show(build, evidence);
  expect(screen.queryByText(/FPS/)).toBeNull();
});
it("qualifica o excesso parcial e permite corrigir ou retirar o teto do PC", async () => {
  const { onBudget } = await show();
  expect(screen.getByText(/Excesso parcial.*100,00/)).toBeTruthy();
  expect(screen.getByText(/cotidiano/i)).toBeTruthy();
  const field = screen.getByRole("textbox", { name: /Teto do PC/ });
  const apply = screen.getByRole("button", { name: "Salvar teto" });
  fireEvent.change(field, { target: { value: "0" } });
  fireEvent.click(apply);
  expect(onBudget).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(field);
  expect(screen.getByText("Informe um valor maior que zero.")).toBeTruthy();
  fireEvent.change(field, { target: { value: "1.200,05" } });
  fireEvent.click(apply);
  expect(onBudget).toHaveBeenCalledWith(120005, apply);
  fireEvent.click(screen.getByRole("button", { name: "Remover teto" }));
  expect(onBudget).toHaveBeenLastCalledWith(
    undefined,
    screen.getByRole("button", { name: "Remover teto" }),
  );
});

it("copia só os dados públicos e permite tentar novamente após recusa", async () => {
  const writeText = vi
    .fn<(value: string) => Promise<void>>()
    .mockRejectedValueOnce(new Error("privado"))
    .mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await show({
    ...build,
    budgetCents: 120000,
    items: [
      ...build.items,
      { kind: "component", mode: "buy", modelId: "id-privado", quantity: 1 },
    ],
  });
  expect(screen.getByText(/Saldo parcial.*200,00/)).toBeTruthy();
  const copy = screen.getByRole("button", { name: "Copiar lista" });
  fireEvent.click(copy);
  expect(await screen.findByText(/Não foi possível copiar/)).toBeTruthy();
  fireEvent.click(copy);
  expect(await screen.findByText("Lista copiada.")).toBeTruthy();
  const text = writeText.mock.calls[1]?.[0];
  expect(text).toMatch(/\d{2}\/\d{2}\/\d{4}/);
  expect(text).toMatch(/2 × Disco A.*1\.000,00/);
  expect(text).toMatch(/pendente/i);
  expect(text).not.toMatch(/ssd|id-privado|https|cotidiano|1\.200,00|loja-a/i);
});
it("abre a revisão e encaminha a limpeza pelo próprio acionador", async () => {
  const { onCheck, onClear } = await show();
  fireEvent.click(
    screen.getByRole("button", { name: "Revisar compatibilidade" }),
  );
  expect(onCheck).toHaveBeenCalledOnce();
  expect(screen.getByRole("button", { name: "Restaurar" })).toBeTruthy();
  const trigger = screen.getByRole("button", { name: "Limpar montagem" });
  fireEvent.click(trigger);
  expect(onClear).toHaveBeenCalledWith(trigger);
});

it.each([
  [
    { purpose: "study-work", workload: "multitarefa" },
    "Estudo e trabalho · multitarefa",
  ],
  [
    { game: "cs2", resolution: "1080p", priority: "fluidez" },
    "CS2 · 1080p · Mais FPS",
  ],
  [
    { game: "cs2", resolution: "1080p", priority: "qualidade" },
    "CS2 · 1080p · Melhor imagem",
  ],
  [
    { game: "valorant", resolution: "1080p", priority: "fluidez" },
    "Valorant · 1080p · Mais FPS",
  ],
  [
    { game: "valorant", resolution: "1080p", priority: "qualidade" },
    "Valorant · 1080p · Melhor imagem",
  ],
] as const)("preserva o perfil %o sem estimar FPS", async (profile, label) => {
  await show({ ...build, profile });
  expect(screen.getByText(label)).toBeTruthy();
  expect(
    screen.queryByText(
      "workload" in profile ? /FPS/ : /\d+\s*FPS|FPS\s*[:·]?\s*\d+/i,
    ),
  ).toBeNull();
});
it("não recupera o rascunho anterior ao remover o teto salvo", () => {
  const actions = { onBudget: vi.fn(), onClear: vi.fn(), busy: false };
  function options(editRevision: number, budgetCents?: number) {
    return (
      <WorkbenchOptions
        {...actions}
        snapshot={{
          build: { ...build, editRevision, budgetCents },
          prices: { status: "loading" },
        }}
      />
    );
  }
  const { rerender } = render(options(1));
  fireEvent.click(screen.getByText("Mais opções"));
  const field = screen.getByRole("textbox", { name: /Teto do PC/ });
  fireEvent.change(field, { target: { value: "1250" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar teto" }));
  rerender(options(2, 125000));
  fireEvent.click(screen.getByRole("button", { name: "Remover teto" }));
  rerender(options(3));
  expect(document.activeElement).toBe(field);
  expect(screen.getByDisplayValue("")).toBe(field);
});
