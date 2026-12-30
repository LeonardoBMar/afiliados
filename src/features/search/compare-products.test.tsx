// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { storeIdSchema } from "@/features/catalog/sellers";
import { catalogClock } from "@/mocks/catalog-clock";
import { createComparisonCatalog } from "@/mocks/desktop-comparison";
import { readComparisonItems } from "./actions";
import { createSearchQuery } from "./queries";
import { ComparisonTable } from "./comparison-table";
import { CompareProducts, CompareToggle } from "./compare-products";
import type { ResultItem } from "./result-schemas";
vi.mock("./actions", () => ({
  checkSearchOffer: vi.fn(),
  readComparisonItems: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(cleanup);
const comparison: NonNullable<ResultItem["desktopComparison"]> = {
  revision: 1,
  composition: "Composição exata",
  offers: [],
  connectivity: {
    wifi: "Desconhecido",
    bluetooth: "Desconhecido",
    ethernet: "Desconhecido",
    ports: "Desconhecido",
  },
};
it("compara variantes de PC sem preço, explica restrições e devolve foco ao limpar", async () => {
  const user = userEvent.setup();
  const desktop: ResultItem = {
    kind: "desktop",
    desktopComparison: comparison,
    id: "pc-a",
    familyId: "pc",
    category: "computador",
    name: "Torre 8 GB",
    attributes: { ram: "8 GB" },
  };
  const models: ResultItem[] = [
    desktop,
    {
      ...desktop,
      id: "pc-b",
      name: "Torre 16 GB",
      attributes: { ram: "16 GB" },
    },
    {
      ...desktop,
      kind: "component",
      id: "cpu",
      category: "cpu",
      name: "CPU",
    },
  ];
  render(
    <CompareProducts available={[]} query="" filters={{}}>
      {models.map((item) => (
        <CompareToggle key={item.id} item={item} />
      ))}
    </CompareProducts>,
  );
  const first = screen.getByRole("checkbox", { name: /Torre 8/ });
  await user.click(first);
  await user.click(screen.getByRole("checkbox", { name: /CPU/ }));
  expect(screen.getByText(/mesma categoria/)).toBeTruthy();
  await user.click(screen.getByRole("checkbox", { name: /Torre 16/ }));
  await user.click(screen.getByRole("button", { name: /Remover Torre 8/ }));
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: /Remover Torre 16/ }),
  );
  await user.click(screen.getByRole("button", { name: "Limpar comparação" }));
  expect(screen.queryByRole("region", { name: /Comparação/ })).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("checkbox", { name: /Torre 16/ }),
  );
});
it("sinaliza preço ausente e diferenças entre variantes do mesmo PC", () => {
  const common = {
    kind: "desktop",
    category: "computador",
    familyId: "torre",
    desktopComparison: comparison,
  } as const;
  render(
    <ComparisonTable
      onReturn={vi.fn()}
      query="torre"
      filters={{}}
      items={[
        {
          ...common,
          id: "menor",
          name: "PC 8 GB",
          attributes: { ram: "8 GB" },
        },
        {
          ...common,
          id: "maior",
          name: "PC 16 GB",
          attributes: { ram: "16 GB" },
          desktopComparison: {
            ...comparison,
            offers: [{ id: "oferta-a", seller: "Loja A", pixCents: 450000 }],
          },
        },
      ]}
    />,
  );
  expect(
    screen.getByRole("row", { name: /Vendedor Desconhecido Loja A/ }),
  ).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "PC 16 GB" })
      .querySelector("[data-search-illustration]"),
  ).toBeTruthy();
  expect(screen.getByText("16 GB").classList.contains("text-right")).toBe(true);
  expect(screen.getByText(/4.500/).classList.contains("text-mono-sm")).toBe(
    true,
  );
  expect(screen.getByText("Preço pendente")).toBeTruthy();
  expect(
    screen.getByRole("row", { name: /Memória RAM Diferença 8 GB 16 GB/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "PC 16 GB" }).getAttribute("href"),
  ).toBe("/produto/maior");
});

it("identifica revisões do mesmo modelo ao remover", async () => {
  const user = userEvent.setup();
  render(
    <CompareProducts available={[]} query="" filters={{}}>
      {["A", "B"].map((id) => (
        <CompareToggle
          key={id}
          item={{
            kind: "component",
            name: "Placa",
            id,
            category: "graphics",
            hardwareRevision: id,
          }}
        />
      ))}
    </CompareProducts>,
  );
  for (const choice of screen.getAllByRole("checkbox"))
    await user.click(choice);
  await user.click(
    screen.getByRole("button", { name: "Remover Placa B da comparação" }),
  );
  expect(
    screen.getByRole("button", { name: "Remover Placa A da comparação" }),
  ).toBe(document.activeElement);
});

it("mantém a célula vinculada ao modelo quando a ordem das colunas muda", () => {
  const first: ResultItem = {
    id: "gpu-1",
    name: "Placa 1",
    kind: "component",
    category: "graphics",
    brand: "Atlas",
  };
  const second = { ...first, id: "gpu-2", name: "Placa 2", brand: "Nova" };
  const props = { query: "gpu", filters: {}, onReturn: vi.fn() };
  const { rerender } = render(
    <ComparisonTable items={[first, second]} {...props} />,
  );
  const atlas = screen.getByRole("cell", { name: "Atlas" });
  rerender(<ComparisonTable items={[second, first]} {...props} />);
  expect(screen.getByRole("cell", { name: "Atlas" })).toBe(atlas);
  expect(atlas.previousElementSibling?.textContent).toBe("Nova");
});

it("atualiza a comparação aberta quando o PC perde as ofertas", async () => {
  const data = createComparisonCatalog();
  const read = createSearchQuery({
    load: async () => data,
    clock: catalogClock,
  });
  const user = userEvent.setup();
  function list(items: ResultItem[]) {
    return (
      <CompareProducts available={items} query="Atlas" filters={{}}>
        {items.map((item) => (
          <CompareToggle key={item.id} item={item} />
        ))}
      </CompareProducts>
    );
  }
  const { rerender, container } = render(list((await read("Atlas")).items));
  for (const name of [/Atlas G$/, /Atlas Pro/])
    await user.click(screen.getByRole("checkbox", { name }));
  const dialog = container.querySelector("dialog");
  if (!dialog) throw new Error("Comparação ausente");
  Object.assign(dialog, { showModal: () => dialog.setAttribute("open", "") });
  await user.click(screen.getByRole("button", { name: "Comparar" }));
  screen.getByRole("combobox").focus();
  for (const offer of data.offers)
    if (offer.modelId === "atlas-g") offer.inStock = false;
  rerender(list((await read("Atlas")).items));
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.getByText("Preço pendente")).toBeTruthy();
  expect(screen.queryByText(/4\.490,00/)).toBeNull();
  expect(document.activeElement).toBe(
    screen.getByRole("region", { name: /Tabela de comparação/ }),
  );
  const back = screen.getByRole("button", { name: "Fechar comparação" });
  back.focus();
  rerender(list([]));
  expect(document.activeElement).toBe(back);
  expect(
    screen.getByRole("row", { name: /Memória RAM Desconhecido Desconhecido/ }),
  ).toBeTruthy();
  expect(screen.getAllByText("Preço pendente")).toHaveLength(2);
  expect(screen.queryByText(/5\.190,00/)).toBeNull();
});

it("permite recuperar a seleção quando falha a consulta do modelo fora dos filtros", async () => {
  const user = userEvent.setup();
  const mouse: ResultItem = {
    kind: "peripheral",
    category: "mouse",
    id: "a",
    name: "Mouse A",
  };
  const other = { ...mouse, id: "b", name: "Mouse B" };
  const read = vi.mocked(readComparisonItems);
  read
    .mockRejectedValueOnce(new Error("Sem rede"))
    .mockRejectedValueOnce(new Error("Ainda sem rede"))
    .mockResolvedValueOnce([mouse]);
  const grid = (available: ResultItem[]) => (
    <CompareProducts
      available={available}
      query=""
      filters={{ stores: [storeIdSchema.parse("orbital")] }}
    >
      {available.map((item) => (
        <CompareToggle key={item.id} item={item} />
      ))}
    </CompareProducts>
  );
  const { rerender } = render(grid([mouse, other]));
  for (const box of screen.getAllByRole("checkbox")) await user.click(box);
  rerender(grid([other]));
  const retry = await screen.findByRole("button", {
    name: "Tentar recuperar comparação",
  });
  await user.click(retry);
  const again = await screen.findByRole("button", {
    name: "Tentar recuperar comparação",
  });
  expect(document.activeElement).toBe(again.closest('[role="alert"]'));
  await user.click(again);
  expect(await screen.findByRole("button", { name: "Comparar" })).toBeTruthy();
  expect(screen.getByText(/2 de 4/)).toBeTruthy();
});
