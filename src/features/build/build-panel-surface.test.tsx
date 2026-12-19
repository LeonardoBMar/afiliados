// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BuildPanelSurface } from "./build-panel-surface";

afterEach(cleanup);

it("mantém o foco entre os controles e permite fechar o painel pelo botão", () => {
  const onClose = vi.fn();
  render(
    <BuildPanelSurface dialogId="build" onClose={onClose}>
      <button type="button">Ajustar quantidade</button>
    </BuildPanelSurface>,
  );
  const dialog = document.querySelector("dialog");
  dialog?.setAttribute("open", "");
  if (dialog) Object.assign(dialog, { close: onClose });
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
