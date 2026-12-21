// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { SortSummary } from "./sort-summary";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

function showOrder() {
  render(
    <details>
      <SortSummary>Menor preço</SortSummary>
    </details>,
  );
}

it("restaura o foco apenas ao retornar à ordenação", () => {
  window.history.replaceState(null, "", "/busca#ordenar");
  showOrder();
  expect(document.activeElement).toBe(screen.getByText("Menor preço"));
});

it("respeita o foco já movido pelo teclado antes da hidratação", () => {
  window.history.replaceState(null, "", "/busca#ordenar");
  render(<a href="/busca">Produto</a>);
  const product = screen.getByRole("link");
  product.focus();
  showOrder();
  expect(document.activeElement).toBe(product);
});
