// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
afterEach(cleanup);
const empty = { formatVersion: 1 as const, editRevision: 0, items: [] };
it("mantém o foco e permite cancelar enquanto outra aba atualiza as posições", async () => {
  const user = userEvent.setup();
  const onDecide = vi.fn();
  const request = {
    operation: "add" as const,
    build: empty,
    proposedBuild: empty,
    previous: undefined,
    proposed: {
      modelId: "cpu",
      quantity: 1,
      kind: "component" as const,
      mode: "buy" as const,
    },
    count: 1,
    impact: { compatibility: "unknown" as const },
  };
  function panel(refreshing: boolean) {
    return (
      <BuildPanelConfirmation
        refreshing={refreshing}
        busy={false}
        request={request}
        onDecide={onDecide}
      />
    );
  }
  const view = render(panel(false));
  const confirm = screen.getByRole("button", { name: "Confirmar alteração" });
  confirm.focus();
  view.rerender(panel(true));
  await user.keyboard("{Enter}");
  expect(onDecide).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(confirm);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(onDecide).toHaveBeenCalledWith("cancel");
  view.rerender(panel(false));
  await user.click(confirm);
  expect(onDecide).toHaveBeenLastCalledWith("confirm");
});
it("mostra os modelos a substituir e distingue a restauração de uma limpeza", () => {
  const cpu = {
    kind: "component" as const,
    mode: "buy" as const,
    quantity: 1,
    modelId: "cpu",
  };
  const request = {
    operation: "restore" as const,
    previous: undefined,
    proposed: undefined,
    count: 1,
    impact: { compatibility: "unknown" as const },
    build: { ...empty, items: [cpu] },
    proposedBuild: { ...empty, items: [{ ...cpu, modelId: "cpu-2" }] },
    labels: [
      { id: "cpu", name: "Processador A" },
      { id: "cpu-2", name: "Processador B" },
    ],
  };
  render(
    <BuildPanelConfirmation
      busy={false}
      request={request}
      onDecide={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Confirmar restauração" }),
  ).toBeTruthy();
  expect(screen.getByText(/Processador A/)).toBeTruthy();
  expect(screen.getByText(/Processador B/)).toBeTruthy();
  expect(screen.queryByText(/Limpar/)).toBeNull();
});
it("explica o reaproveitamento concorrente e qualifica o saldo parcial", () => {
  const part = { modelId: "memory", quantity: 2, kind: "component" as const };
  render(
    <BuildPanelConfirmation
      request={{
        operation: "mode",
        build: empty,
        proposedBuild: empty,
        count: 1,
        previous: { ...part, mode: "buy" },
        proposed: { ...part, mode: "reuse" },
        impact: {
          compatibility: "unknown",
          balanceCents: 20000,
          pc: { status: "subtotal", pending: 1, knownCents: 300 },
        },
      }}
      busy={false}
      onDecide={vi.fn()}
    />,
  );
  expect(screen.getByText(/Já possuo/)).toBeTruthy();
  expect(screen.getByText(/Saldo parcial/)).toBeTruthy();
  expect(screen.queryByText(/Quantidade de 2 para 2/)).toBeNull();
});
