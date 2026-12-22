// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BuildPanelSurface } from "./build-panel-surface";

afterEach(cleanup);

it("mantém o foco entre os controles e permite fechar o painel pelo botão", () => {
  const onClose = vi.fn();
  render(
    <BuildPanelSurface
      dialogId="build"
      onClose={vi.fn()}
      onRequestClose={onClose}
    >
      <button type="button">Ajustar quantidade</button>
    </BuildPanelSurface>,
  );
  const dialog = document.querySelector("dialog");
  dialog?.setAttribute("open", "");
  const close = screen.getByRole("button", { name: "Fechar Minha Build" });
  const quantity = screen.getByRole("button", { name: "Ajustar quantidade" });
  close.focus();
  fireEvent.keyDown(close, { key: "Tab", shiftKey: true });
  expect(document.activeElement).toBe(quantity);
  fireEvent.keyDown(quantity, { key: "Tab" });
  expect(document.activeElement).toBe(close);
  fireEvent.click(close);
  expect(onClose).toHaveBeenCalledOnce();
});

it("preserva o foco válido e o recupera se o controle deixar de existir", () => {
  const props = {
    dialogId: "build",
    onClose: vi.fn(),
    onRequestClose: vi.fn(),
  };
  function panel(label: string) {
    return (
      <BuildPanelSurface {...props}>
        {label && <button type="button">{label}</button>}
      </BuildPanelSurface>
    );
  }
  const { rerender } = render(panel("Ajustar"));
  document.querySelector("dialog")?.setAttribute("open", "");
  const control = screen.getByRole("button", { name: "Ajustar" });
  control.focus();
  rerender(panel("Continuar"));
  expect(document.activeElement).toBe(control);
  rerender(panel(""));
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Fechar Minha Build" }),
  );
});
