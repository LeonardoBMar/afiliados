// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { ComparisonTable } from "./comparison-table";
import { CompareProducts, CompareToggle } from "./compare-products";
import type { ResultItem } from "./result-schemas";
afterEach(cleanup);
it("compara variantes de PC sem preço, explica restrições e devolve foco ao limpar", async () => {
  const user = userEvent.setup();
  const desktop: ResultItem = {
    kind: "desktop",
    id: "pc-a",
    familyId: "pc",
    category: "computador",
    name: "Torre 8 GB",
    attributes: { ram: "8 GB" },
  };
  const models = [
    desktop,
    {
      ...desktop,
      id: "pc-b",
      name: "Torre 16 GB",
      attributes: { ram: "16 GB" },
    },
    {
      ...desktop,
      kind: "component" as const,
      id: "cpu",
      category: "cpu",
      name: "CPU",
    },
  ];
  render(
    <CompareProducts query="" filters={{}}>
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
    kind: "desktop" as const,
    category: "computador",
    familyId: "torre",
  };
  render(
    <ComparisonTable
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
          pixCents: 450000,
        },
      ]}
    />,
  );
  expect(screen.getByText("Preço pendente")).toBeTruthy();
  expect(
    screen.getByRole("row", { name: /Memória do PC Diferença 8 GB 16 GB/ }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: "PC 16 GB" }).getAttribute("href"),
  ).toBe("/busca?q=torre&item=maior");
});
