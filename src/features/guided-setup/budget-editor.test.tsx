// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FormEvent } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { BudgetEditor } from "./budget-editor";

afterEach(cleanup);

test("preserva a digitação parcial e o cursor e formata o teto ao sair do campo", async () => {
  const user = userEvent.setup();
  render(<BudgetEditor />);
  const field = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Teto do orçamento em reais",
  });

  expect(field.value).toBe("");
  expect(field.inputMode).toBe("decimal");

  await user.type(field, "4419,");
  expect(field.value).toBe("4419,");

  await user.keyboard("99{ArrowLeft}");
  await user.keyboard("5{Backspace}");
  expect(field.value).toBe("4419,99");
  expect(field.selectionStart).toBe(6);

  await user.tab();
  expect(field.value).toBe("4.419,99");
  expect(document.activeElement).toBe(screen.getByRole("slider"));
});

test("aplica os três atalhos sem enviar e destaca somente o teto exato", async () => {
  const user = userEvent.setup();
  const submit = vi.fn((event: FormEvent<HTMLFormElement>) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={submit}>
      <BudgetEditor />
    </form>,
  );
  const field = screen.getByRole<HTMLInputElement>("textbox");
  const shortcuts = [
    ["R$ 3 mil", "3.000,00"],
    ["R$ 4 mil", "4.000,00"],
    ["R$ 5 mil", "5.000,00"],
  ] as const;

  for (const [label, value] of shortcuts) {
    await user.click(screen.getByRole("button", { name: label }));
    expect(field.value).toBe(value);
    expect(screen.getByRole("button", { pressed: true }).textContent).toBe(
      label,
    );
  }

  await user.click(field);
  await user.keyboard("{Backspace}1");
  expect(field.value).toBe("5.000,01");
  expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  await user.tab();
  await user.keyboard("{ArrowRight}");
  expect(field.value).toBe("5.100,00");
  expect(submit).not.toHaveBeenCalled();
});

test.each([
  ["R$ 1.800,00", "1.800,00"],
  ["R$ 15.000,50", "15.000,50"],
  ["R$ 90.071.992.547.409,91", "90.071.992.547.409,91"],
])("preserva a colagem fora da escala (%s)", async (pasted, formatted) => {
  const user = userEvent.setup();
  render(<BudgetEditor />);
  const field = screen.getByRole<HTMLInputElement>("textbox");
  const slider = screen.getByRole("slider");

  await user.click(field);
  await user.paste(pasted);
  expect(field.value).toBe(pasted);
  expect(screen.queryByText("R$", { exact: true })).toBeNull();
  await user.tab();
  expect(document.activeElement).toBe(slider);
  expect(field.value).toBe(formatted);
  expect(screen.getByText("R$", { exact: true })).toBeTruthy();
  expect(slider.getAttribute("aria-valuetext")).toBe("Sem ajuste");
  expect(screen.getByRole("status").textContent).toBe(
    "Valor aceito. A barra ajusta apenas de R$ 2.500 a R$ 12.000.",
  );
});
