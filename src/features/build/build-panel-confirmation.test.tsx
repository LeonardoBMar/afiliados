// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
afterEach(cleanup);
it("mantém o foco e permite cancelar enquanto outra aba atualiza as posições", async () => {
  const user = userEvent.setup();
  const onDecide = vi.fn();
  const request = {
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
