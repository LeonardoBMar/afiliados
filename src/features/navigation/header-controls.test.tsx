// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HeaderControls } from "./header-controls";
import { BuildAccessContext } from "./build-access";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("só oferece Minha Build quando existe um destino funcional", () => {
  render(<HeaderControls home />);
  expect(screen.queryByRole("button", { name: /Minha Build/ })).toBeNull();
  expect(screen.getByRole("link", { name: "Radar de Ofertas" })).toBeTruthy();
});

it("oferece o Modo Bancada no desktop e no menu móvel só quando disponível", () => {
  const { rerender } = render(<HeaderControls home guidedAvailable />);
  const link = { name: "Modo Bancada" };
  expect(screen.queryByRole("link", link)).toBeNull();
  rerender(<HeaderControls home guidedAvailable benchAvailable />);
  expect(screen.getByRole("link", link).getAttribute("href")).toBe("/bancada");
  const drawer = screen.getByRole("dialog", { hidden: true });
  drawer.setAttribute("open", "");
  expect(within(drawer).getByRole("link", link).getAttribute("href")).toBe(
    "/bancada",
  );
});

it.each([
  [0, ""],
  [1, "1"],
  [99, "99"],
  [100, "99+"],
])("mostra %s modelos distintos com o indicador %s", (count, badge) => {
  render(
    <BuildAccessContext value={{ count, dialogId: "build", open: vi.fn() }}>
      <HeaderControls home />
    </BuildAccessContext>,
  );
  const trigger = screen.getByRole("button", {
    name: count
      ? `Minha Build ${badge} ${count === 1 ? "modelo" : "modelos"}`
      : "Minha Build",
  });
  expect(trigger.textContent).toBe(
    badge ? "Minha Build " + badge : "Minha Build",
  );
});

it("fecha o menu antes de abrir a montagem e usa o acionador do menu como origem", () => {
  const open = vi.fn(() =>
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull(),
  );
  render(
    <BuildAccessContext value={{ count: 1, dialogId: "build", open }}>
      <HeaderControls home />
    </BuildAccessContext>,
  );
  const menuTrigger = screen.getByRole("button", { name: "Abrir menu" });
  const dialog = screen.getByRole("dialog", { hidden: true });
  Object.assign(dialog, {
    showModal: () => dialog.setAttribute("open", ""),
    close: () => dialog.removeAttribute("open"),
  });
  fireEvent.click(menuTrigger);
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Minha Build 1 modelo" }),
  );
  expect(open).toHaveBeenCalledWith(menuTrigger);
});
