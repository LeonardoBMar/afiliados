// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GameScenery } from "./game-scenery";

afterEach(cleanup);

describe("GameScenery", () => {
  it("aplica opacidade de seleção e carregamento explícitos sem acoplar interação externa", () => {
    const { container, rerender } = render(
      <GameScenery game="cs2" loading="eager" />,
    );
    const image = container.querySelector("img");
    expect(image?.getAttribute("loading")).toBe("eager");
    expect(image?.className).toContain("opacity-80");
    expect(image?.className).not.toContain("aria-pressed");

    rerender(<GameScenery game="valorant" selected loading="lazy" />);
    const selectedImage = container.querySelector("img");
    expect(selectedImage?.getAttribute("loading")).toBe("lazy");
    expect(selectedImage?.className).toContain("opacity-100");
  });

  it("exibe o ícone substituto quando a capa falha ao carregar", () => {
    const { container } = render(<GameScenery game="cs2" />);
    const image = container.querySelector("img");
    if (!image) throw new Error("Imagem da capa ausente");

    fireEvent.error(image);

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
