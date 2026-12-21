// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect } from "vitest";
import { ViewSwitch } from "./presentation";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
it("inicia em grade e restaura somente a preferência válida", async () => {
  const user = userEvent.setup();
  const first = render(<ViewSwitch />);
  expect(
    screen
      .getByRole("button", { name: "Mostrar grade" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await user.click(screen.getByRole("button", { name: "Mostrar lista" }));
  first.unmount();
  render(<ViewSwitch />);
  expect(
    screen
      .getByRole("button", { name: "Mostrar lista" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});
