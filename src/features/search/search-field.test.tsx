// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { SearchField } from "./search-field";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("rejeita resposta inválida e devolve o foco ao campo na nova tentativa", async () => {
  const user = userEvent.setup();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => [{ id: "sem-nome" }] })
    .mockResolvedValue({
      ok: true,
      json: async () => [
        { kind: "category", group: "Categorias", label: "Mouse", id: "mouse" },
      ],
    });
  vi.stubGlobal("fetch", fetch);
  render(<SearchField />);
  const input = screen.getByRole("combobox");
  await user.type(input, "mo");
  await user.click(
    await screen.findByRole("button", { name: "Tentar novamente" }),
  );
  const option = await screen.findByRole("option");
  expect(document.activeElement).toBe(input);
  option.scrollIntoView = vi.fn();
  await user.keyboard("{ArrowUp}");
  expect(input.getAttribute("aria-activedescendant")).toBe(option.id);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/busca?q=mo");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("option")).toBeNull();
  expect(screen.getByDisplayValue("mo")).toBe(input);
  await user.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
  expect(document.activeElement).toBe(input);
  expect(input.getAttribute("aria-expanded")).toBe("false");
  expect(fetch).toHaveBeenCalledTimes(2);
});
