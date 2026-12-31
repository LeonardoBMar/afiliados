// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DesktopAccessContext } from "@/lib/desktop-access";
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

it("mantém os atalhos locais da Home na gaveta sem repetir seções na cápsula integrada", () => {
  render(
    <DesktopAccessContext value={{ href: "/busca?categoria=computador" }}>
      <HeaderControls home />
    </DesktopAccessContext>,
  );
  expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Periféricos",
    "Ofertas",
  ]);
  const drawer = screen.getByRole("dialog", { hidden: true });
  drawer.setAttribute("open", "");
  for (const name of ["Jogos", "Radar de Ofertas", "Como funciona"])
    expect(within(drawer).getByRole("link", { name })).toBeTruthy();
});

it("destaca PCs montados em Montar PC e no menu móvel com o destino contextual", () => {
  const href = "/busca?categoria=computador&precoMax=3500";
  render(
    <DesktopAccessContext value={{ href, section: "build" }}>
      <HeaderControls home={false} />
    </DesktopAccessContext>,
  );
  const trigger = screen.getByRole("button", {
    name: "Montar PC",
    current: "location",
  });
  fireEvent.click(trigger);
  const pc = { name: "PCs montados", current: "location" } as const;
  const link = screen.getByRole("link", pc);
  expect(link.getAttribute("href")).toBe(href);
  link.focus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(document.activeElement).toBe(trigger);
  const drawer = screen.getByRole("dialog", { hidden: true });
  drawer.setAttribute("open", "");
  expect(within(drawer).getByRole("link", pc).getAttribute("href")).toBe(href);
  expect(
    within(drawer)
      .getByRole("link", { name: "Como funciona" })
      .getAttribute("href"),
  ).toBe("/como-funciona");
  expect(
    within(drawer)
      .getByRole("link", { name: "Radar de Ofertas" })
      .getAttribute("href"),
  ).toBe("/#radar-titulo");
});

it("marca Ofertas nos dois menus e limpa a marca ao voltar para a busca geral", () => {
  const href = "/busca?categoria=computador";
  const { rerender } = render(
    <DesktopAccessContext value={{ href, section: "offers" }}>
      <HeaderControls home={false} />
    </DesktopAccessContext>,
  );
  const offer = { name: "Ofertas", current: "location" } as const;
  expect(screen.getByRole("link", offer).getAttribute("href")).toBe(
    "/busca?ofertas=1",
  );
  const drawer = screen.getByRole("dialog", { hidden: true });
  drawer.setAttribute("open", "");
  expect(within(drawer).getByRole("link", offer)).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: "Montar PC" })
      .hasAttribute("aria-current"),
  ).toBe(false);
  rerender(
    <DesktopAccessContext value={{ href, section: "search" }}>
      <HeaderControls home={false} />
    </DesktopAccessContext>,
  );
  expect(screen.queryByRole("link", offer)).toBeNull();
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
