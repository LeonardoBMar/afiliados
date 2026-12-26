// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { evaluateBuildCompatibility } from "@/features/catalog/build-evaluation";
import { readBuildPrices } from "./pricing";
import { Workbench } from "./workbench";
import type { BuildSnapshot } from "./local-store";
import type { BuildEditOptions } from "./use-build-panel-editing";
import type { ReactNode } from "react";
const { read, edits } = vi.hoisted(() => ({ read: vi.fn(), edits: vi.fn() }));
vi.mock("./actions", () => ({ readWorkbenchCompatibility: read }));
vi.mock("./development-build", () => ({ useBuildDemoEdits: edits }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
function QuickView({
  children,
  onClose,
}: {
  children?: ReactNode;
  onClose: () => void;
}) {
  return (
    <div role="dialog">
      {children}
      <button onClick={onClose}>Fechar</button>
    </div>
  );
}
const build = { formatVersion: 1, editRevision: 0, items: [] } as const;
function show(snapshot: BuildSnapshot) {
  edits.mockReturnValue({ snapshot });
  return render(<Workbench QuickView={QuickView} />);
}
it("oferece as posições principais e o Guiado sem consultar uma montagem vazia", () => {
  show({ build: { ...build, items: [] }, prices: { status: "empty" } });
  expect(
    screen.getByRole("link", { name: /Modo Guiado/ }).getAttribute("href"),
  ).toEqual("/modo-guiado");
  expect(
    screen
      .getByRole("link", { name: /Escolher Processador/ })
      .getAttribute("href"),
  ).toEqual(expect.stringContaining("/busca"));
  expect(read).not.toHaveBeenCalled();
});
const item = {
  kind: "component",
  mode: "reuse",
  modelId: "cpu",
  quantity: 1,
} as const;
const selected = { ...build, items: [item] };
it("mantém o item ao falhar a consulta e permite recuperar o diagnóstico", async () => {
  read
    .mockResolvedValueOnce(null)
    .mockResolvedValue(evaluateBuildCompatibility({ items: [] }));
  show({ build: selected, prices: { status: "unavailable" } });
  expect(screen.getByText(/Preços indisponíveis/)).toBeTruthy();
  fireEvent.click(
    await screen.findByRole("button", { name: "Tentar diagnóstico novamente" }),
  );
  expect(
    await screen.findByRole("button", { name: /Diagnóstico da montagem/ }),
  ).toBeTruthy();
  expect(screen.getByRole("table").textContent).toContain("Já possuo");
  expect(screen.queryByText("Modelo indisponível")).toBeNull();
  expect(screen.queryByText(/0 preços pendentes/)).toBeNull();
  expect(read).toHaveBeenCalledTimes(2);
});
it("ignora a consulta atrasada após limpar a montagem", async () => {
  let release: (value: null) => void = () => {};
  read.mockReturnValue(
    new Promise<null>((resolve) => {
      release = resolve;
    }),
  );
  const view = show({ build: selected, prices: { status: "loading" } });
  expect(screen.getByText(/Conferindo preços/)).toBeTruthy();
  edits.mockReturnValue({ snapshot: { build, prices: { status: "empty" } } });
  view.rerender(<Workbench QuickView={QuickView} />);
  release(null);
  expect(await screen.findByRole("link", { name: /Modo Guiado/ })).toBeTruthy();
  expect(screen.queryByText(/Tentar diagnóstico/)).toBeNull();
});
it("mantém monitor na posição própria e permite saltar diretamente à linha", async () => {
  const monitor = {
    modelId: "display",
    quantity: 1,
    kind: "peripheral",
    mode: "reuse",
  } as const;
  const current = { ...build, items: [monitor] };
  const prices = await readBuildPrices(
    {
      clock: () => new Date("2026-04-20T10:00:00Z"),
      load: async () => ({
        models: [
          {
            id: "display",
            name: "Tela A",
            status: "published",
            kind: "peripheral",
            category: "monitor",
          },
        ],
        offers: [],
        stores: [],
      }),
    },
    current,
  );
  read.mockResolvedValue(evaluateBuildCompatibility({ items: [] }));
  show({ build: current, prices });
  const button = await screen.findByRole("button", {
    name: "Visão rápida de Tela A",
  });
  expect(button.closest("tbody")?.id).toBe("posicao-monitor");
  expect(
    screen.getByRole("link", { name: "Monitor · 1" }).getAttribute("href"),
  ).toBe("#posicao-monitor");
});
it("identifica as funções incluídas também nos atalhos para posições", async () => {
  const report = evaluateBuildCompatibility({ items: [] });
  read.mockResolvedValue({
    ...report,
    composition: {
      ...report.composition,
      integratedGraphics: true,
      includedCooling: true,
    },
  });
  const prices = await readBuildPrices(
    {
      clock: () => new Date("2026-04-20T10:00:00Z"),
      load: async () => ({
        models: [
          {
            id: "cpu",
            name: "CPU",
            role: "cpu",
            status: "published",
            kind: "component",
            included: ["cooling", "graphics"],
          },
        ],
        offers: [],
        stores: [],
      }),
    },
    selected,
  );
  show({ build: selected, prices });
  expect(
    await screen.findByRole("link", { name: "Cooler · Incluído" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "Placa de vídeo · Integrada" }),
  ).toBeTruthy();
});
it("mantém monitor reaproveitado na posição técnica sem cotação", async () => {
  const current = {
    ...build,
    items: [
      {
        modelId: "display",
        quantity: 1,
        kind: "peripheral",
        mode: "reuse",
      } as const,
    ],
  };
  read.mockResolvedValue({
    ...evaluateBuildCompatibility({ items: [] }),
    identities: [
      {
        modelId: "display",
        name: "Tela A",
        category: "monitor",
        position: { kind: "peripheral" },
      },
    ],
  });
  show({ build: current, prices: { status: "unavailable" } });
  const row = (
    await screen.findByRole("button", { name: "Visão rápida de Tela A" })
  ).closest("tbody");
  expect(row?.id).toBe("posicao-monitor");
  expect(row?.textContent).toContain("Já possuo");
});
it("reaproveita e remove sem permitir duplicar a CPU", async () => {
  const edit = vi.fn();
  read.mockResolvedValue(null);
  edits.mockReturnValue({
    snapshot: { build: selected, prices: { status: "unavailable" } },
    edit,
  });
  render(<Workbench QuickView={QuickView} />);
  expect(screen.queryByRole("spinbutton")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Voltar a comprar/ }));
  expect(edit).toHaveBeenCalledWith(
    { type: "mode", mode: "buy", modelId: "cpu" },
    expect.objectContaining({ base: selected }),
  );
  fireEvent.click(screen.getByRole("button", { name: /Remover/ }));
  expect(edit).toHaveBeenCalledWith(
    { type: "remove", modelId: "cpu" },
    expect.objectContaining({ base: selected }),
  );
  await screen.findByText(/Tentar diagnóstico/);
});
it("preserva o foco escolhido durante a remoção pendente", async () => {
  read.mockResolvedValue(null);
  const edit = vi.fn<(_command: unknown, options: BuildEditOptions) => void>();
  edits.mockReturnValue({
    snapshot: { build: selected, prices: { status: "unavailable" } },
    edit,
  });
  render(<Workbench QuickView={QuickView} />);
  const retry = await screen.findByRole("button", {
    name: /Tentar diagnóstico/,
  });
  fireEvent.click(screen.getByRole("button", { name: /Remover/ }));
  retry.focus();
  const apply = edit.mock.calls[0]?.[1].onApplied;
  if (!apply) throw new Error("Remoção não agendada");
  apply();
  await new Promise<number>((resolve) => requestAnimationFrame(resolve));
  expect(document.activeElement === retry).toBe(true);
});
