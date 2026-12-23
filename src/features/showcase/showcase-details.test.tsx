// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "../../mocks/catalog";
import { CustomBudget } from "./custom-budget";
import { createShowcaseQuery } from "./queries";
import { TowerCard } from "./tower-card";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("mantém o foco no valor inválido e aplica o teto em centavos antes de voltar ao acionador", () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  // O jsdom não implementa a abertura e o fechamento nativos de dialog.
  const dialog = HTMLDialogElement.prototype;
  const apply = vi.fn(),
    close = vi.fn();
  Object.assign(dialog, {
    show(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  try {
    render(
      <CustomBudget
        editing
        selected
        budgetCents={400012}
        onApply={apply}
        onOpen={vi.fn()}
        onClose={close}
      />,
    );
    const input = screen.getByRole("textbox");
    expect(document.activeElement).toBe(input);
    expect(screen.getByDisplayValue("4000,12")).toBe(input);
    const submit = screen.getByRole("button", { name: "Aplicar orçamento" });
    fireEvent.change(input, { target: { value: "0" } });
    fireEvent.click(submit);
    expect(apply).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(screen.getByText("Informe um valor maior que zero.")).toBeTruthy();
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: "4.419,999" } });
    expect(screen.getByText("Use no máximo duas casas decimais.")).toBeTruthy();
    fireEvent.change(input, { target: { value: "4.419,99" } });
    fireEvent.click(submit);
    expect(apply).toHaveBeenCalledExactlyOnceWith(441999);
    expect(close).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Personalizar" }),
    );
  } finally {
    cleanup();
    Reflect.deleteProperty(dialog, "show");
    Reflect.deleteProperty(dialog, "close");
  }
});

it("distingue vídeo integrado, quantidade de memória e fonte simulada da medição real", async () => {
  const query = createShowcaseQuery(
    async () => createCatalog("single"),
    catalogClock,
  );
  const result = await query({
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
  });
  if (result.status !== "available" || !result.cards[0]?.profile.benchmark)
    throw new Error("Torre sem medição");
  const tower = result.cards[0];
  const { rerender } = render(
    <TowerCard tower={tower} imageSizes="50vw" simulation />,
  );
  expect(screen.getByText("Integrado ao processador")).toBeTruthy();
  expect(
    screen.getByText("Vídeo").closest("dt")?.querySelector(".lucide-monitor"),
  ).toBeTruthy();
  expect(screen.getByText("2 × Módulo DDR4 · 8 GB")).toBeTruthy();
  expect(screen.getByText("Fonte da medição simulada")).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  rerender(<TowerCard tower={tower} imageSizes="50vw" simulation={false} />);
  expect(
    screen.getByRole("link", { name: "Fonte da medição" }).getAttribute("href"),
  ).toBe(tower.profile.benchmark?.source);
});
