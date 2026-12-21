// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { BuildProductAction } from "./build-product-action";
const edits = {
  ids: new Array<string>(),
  busy: false,
  open: vi.fn(),
  add: vi.fn(),
  snapshot: { prices: { status: "empty" } },
};
vi.mock("./development-build", () => ({ useBuildDemoEdits: () => edits }));
afterEach(cleanup);
it("impede reentrada e abre o item já adicionado pelo teclado", async () => {
  const user = userEvent.setup();
  const product = (
    <BuildProductAction
      id="cpu"
      name="Processador"
      kind="component"
      position={{ role: "cpu" }}
    />
  );
  const view = render(product);
  const button = screen.getByRole("button");
  await user.dblClick(button);
  expect(edits.add).toHaveBeenCalledTimes(1);
  edits.ids.push("cpu");
  edits.busy = true;
  view.rerender(
    <BuildProductAction
      id="cpu"
      name="Processador"
      kind="component"
      position={{ role: "cpu" }}
    />,
  );
  fireEvent.click(button);
  expect(edits.open).not.toHaveBeenCalled();
  edits.busy = false;
  view.rerender(product);
  await user.keyboard("{Enter}");
  expect(edits.open).toHaveBeenCalledWith(button, "cpu");
  expect(edits.add).toHaveBeenCalledTimes(1);
});

it("bloqueia adição no HTML inicial até restaurar a montagem da aba", () => {
  const html = renderToStaticMarkup(
    <BuildProductAction
      id="mouse"
      name="Mouse"
      kind="peripheral"
      position={{ kind: "peripheral" }}
    />,
  );
  expect(html).toContain('disabled=""');
});
