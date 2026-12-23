// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Illustration } from "./product-summary";

afterEach(cleanup);
it.each([
  ["monitor", "monitor"],
  ["headset", "headphones"],
  ["mousepad", "rectangle-horizontal"],
] as const)(
  "representa %s sem imagem pelo ícone da categoria",
  (category, icon) => {
    const { container } = render(
      <Illustration
        item={{ id: "modelo", name: "Modelo", kind: "peripheral", category }}
      />,
    );
    const illustration = container.querySelector("svg");
    expect(illustration?.classList.contains(`lucide-${icon}`)).toBe(true);
    expect(illustration?.getAttribute("aria-hidden")).toBe("true");
  },
);
