// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HeaderDemoNavigation } from "./header-demo-navigation";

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
  window.history.replaceState(null, "", "/");
});
it("restaura o foco com Escape e indica a seção ativa após fechar os modos", () => {
  window.history.replaceState(null, "", "/#demo-modo-guiado");
  render(<HeaderDemoNavigation />);
  const menu = screen.getByRole("button", { name: "Montar PC" });
  fireEvent.click(menu);
  const link = screen.getByRole("link", { name: "Modo Guiado" });
  expect(link.getAttribute("aria-current")).toBe("location");
  expect(menu.hasAttribute("aria-current")).toBe(false);
  link.focus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(document.activeElement).toBe(menu);
  expect(menu.getAttribute("aria-expanded")).toBe("false");
  expect(menu.getAttribute("aria-current")).toBe("location");
});

it("abre o menu móvel e o fecha ao seguir o destino ativo", () => {
  window.history.replaceState(null, "", "/#demo-radar");
  render(<HeaderDemoNavigation />);
  const trigger = screen.getByRole("button", { name: "Abrir menu" });
  const dialog = screen.getByRole("dialog", { hidden: true });
  Object.assign(dialog, {
    showModal: () => dialog.setAttribute("open", ""),
    close: () => dialog.removeAttribute("open"),
  });
  fireEvent.click(trigger);
  const drawer = screen.getByRole("dialog", { name: "Menu" });
  const link = within(drawer).getByRole("link", {
    name: "Radar de Ofertas",
    current: "location",
  });
  expect(link.getAttribute("href")).toBe("#demo-radar");
  fireEvent.click(link);
  expect(screen.queryByRole("dialog")).toBeNull();
});
