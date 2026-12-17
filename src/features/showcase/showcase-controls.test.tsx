// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ShowcaseControls } from "./showcase-controls";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

function showControls() {
  render(
    <ShowcaseControls
      initialKey=""
      initialResult={{
        status: "over-budget",
        minimumCents: 442000,
        missingCents: 42000,
      }}
      initialScenario={null}
      simulation={false}
      guidedAvailable
    />,
  );
}

it("combina seleções consecutivas e limpa apenas os filtros da vitrine", () => {
  window.history.replaceState(null, "", "/?origem=home#vitrine");
  showControls();
  for (const name of ["Valorant", "Qualidade de imagem", "Até R$ 4 mil"]) {
    fireEvent.click(screen.getByRole("button", { name }));
  }
  expect(
    Object.fromEntries(new URLSearchParams(window.location.search)),
  ).toEqual({
    origem: "home",
    jogo: "valorant",
    prioridade: "qualidade",
    orcamento: "4000",
  });
  fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
  expect(window.location.search + window.location.hash).toBe(
    "?origem=home#vitrine",
  );
});

it("leva o foco para o outro jogo quando o teto é insuficiente", () => {
  window.history.replaceState(null, "", "/?jogo=valorant&orcamento=4000");
  showControls();
  fireEvent.click(screen.getByRole("button", { name: "Ver outros jogos" }));
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "CS2" }),
  );
  expect(
    screen
      .getByRole("link", { name: "Revisar no Modo Guiado" })
      .getAttribute("href"),
  ).toBe("/modo-guiado?jogo=valorant&prioridade=fluidez&orcamento=4000");
});
