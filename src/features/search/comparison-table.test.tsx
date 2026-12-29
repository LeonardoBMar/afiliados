// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import { createMultiSellerCatalog } from "@/mocks/desktop-offers";
import { ComparisonTable } from "./comparison-table";
import { createSearchQuery } from "./queries";

vi.mock("./actions", () => ({ checkSearchOffer: vi.fn() }));
afterEach(cleanup);
it("troca a oferta inteira e descarta o PIX se a seleção deixar de existir", async () => {
  const data = createMultiSellerCatalog();
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const props = { onReturn: () => undefined, query: "Atlas", filters: {} };
  const { rerender } = render(
    <ComparisonTable {...props} items={(await read("Atlas")).items} />,
  );
  const row = (name: string) =>
    within(screen.getByRole("row", { name: new RegExp("^" + name) })).getByRole(
      "cell",
    ).textContent;
  expect(row("Preço no PIX")).toContain("4.490,00");
  expect(row("Wi-Fi")).toContain("Wi-Fi 6");
  expect(row("Garantia")).toBe("Desconhecido");
  fireEvent.change(
    screen.getByRole("combobox", { name: "Oferta de Atlas G" }),
    { target: { value: "oferta-atlas-g" } },
  );
  expect(row("Preço no PIX")).toContain("4.750,00");
  expect(row("Entrega")).toBe("Montado e configurado");
  expect(row("Garantia")).toContain("12 meses");
  expect(row("Vendedor")).toContain("Loja A");
  expect(row("Sistema operacional")).toContain("Windows 11 Home");
  for (const offer of data.offers) offer.inStock = false;
  rerender(<ComparisonTable {...props} items={(await read("Atlas")).items} />);
  expect(row("Preço no PIX")).toBe("Preço pendente");
  expect(row("Garantia")).toBe("Desconhecido");
  expect(screen.queryByRole("combobox")).toBeNull();
});
