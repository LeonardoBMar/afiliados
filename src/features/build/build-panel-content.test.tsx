// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BuildPanelContent } from "./build-panel-content";

afterEach(cleanup);

it("oferece a Bancada para começar ou continuar a montagem mesmo durante a consulta de preços", () => {
  const actions = {
    busy: false,
    onEdit: vi.fn(),
    onRefresh: vi.fn(),
    onNavigateAway: vi.fn(),
  };
  const build = { formatVersion: 1 as const, editRevision: 0, items: [] };
  const { rerender } = render(
    <BuildPanelContent
      {...actions}
      snapshot={{ build, prices: { status: "empty" } }}
    />,
  );
  expect(
    screen
      .getByRole("link", { name: "Montar peça por peça" })
      .getAttribute("href"),
  ).toBe("/bancada");
  rerender(
    <BuildPanelContent
      {...actions}
      snapshot={{
        build: {
          ...build,
          editRevision: 1,
          items: [
            { modelId: "ssd", quantity: 1, kind: "component", mode: "buy" },
          ],
        },
        prices: { status: "loading" },
      }}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Abrir na Bancada" }).getAttribute("href"),
  ).toBe("/bancada");
});
