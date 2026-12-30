// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PeripheralShowcase } from "./peripheral-showcase";

vi.mock("./actions", () => ({ checkSearchOffer: vi.fn() }));
afterEach(cleanup);

it("mantém a ficha de um único mouse sem inventar comparação, especificações ou preço", () => {
  render(
    <PeripheralShowcase
      items={[
        {
          kind: "peripheral",
          id: "mouse-sem-ficha",
          category: "mouse",
          name: "Vector M0",
        },
      ]}
    />,
  );
  const link = screen.getByRole("link", { name: /Vector M0/ });
  expect(link.getAttribute("href")).toBe("/produto/mouse-sem-ficha");
  expect(screen.getByText("Preço pendente")).toBeTruthy();
  expect(screen.queryByText("Filtros técnicos")).toBeNull();
  expect(screen.queryByText("VS")).toBeNull();
});
