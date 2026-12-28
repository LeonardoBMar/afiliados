// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { presentUnitOffers } from "@/features/catalog/present-offer";
import { createDesktopMarket } from "@/mocks/desktop-offers";
import { DesktopOffers } from "./desktop-offers";

afterEach(cleanup);

function example() {
  const { catalog, now, desktopId, conditions } =
    createDesktopMarket("alternative");
  const offers = presentUnitOffers(
    catalog,
    { id: desktopId, name: "Atlas G" },
    now,
  );
  const choices = conditions.map((condition) => ({
    condition: {
      ...condition,
      confirmed: true,
      warranty:
        condition.assembly.status === "configured"
          ? "12 meses com a loja"
          : undefined,
    },
    readyToUse: condition.assembly.status === "configured",
  }));
  return { offers, choices };
}

it("mantém preço e entrega do mesmo vendedor ao comparar pelo teclado", async () => {
  const user = userEvent.setup();
  render(<DesktopOffers {...example()} />);
  const first = screen.getByRole("radio", {
    name: /Montado sem sistema/,
    description: /Orbital.*Conferida.*Brasília.*Sem link de afiliado/,
  });
  expect(first.closest("label")?.textContent).toMatch(/4\.490,00/);
  screen.getByText(/Requer instalação do sistema/);
  expect(screen.queryByText("Pronto para usar")).toBeNull();
  await user.tab();
  expect(document.activeElement).toBe(first);
  await user.keyboard("{ArrowDown}");
  const second = screen.getByRole("radio", {
    name: /Montado e configurado/,
    description: /Loja A.*Conferida.*Brasília.*Sem link de afiliado/,
    checked: true,
  });
  expect(document.activeElement).toBe(second);
  expect(second.closest("label")?.textContent).toMatch(/4\.750,00/);
  screen.getByText("Pronto para usar");
  screen.getByText(/Windows 11 Home/);
  screen.getByText(/12 meses com a loja/);
  expect(screen.queryByRole("link")).toBeNull();
});

it("avisa sobre a instalação parcial e reinicia o aceite ao trocar de oferta", async () => {
  const user = userEvent.setup();
  const { offers, choices } = example();
  const partial = createDesktopMarket("partial");
  const [condition] = partial.conditions;
  if (!condition) throw new Error("Condição ausente");
  render(
    <DesktopOffers
      offers={offers}
      choices={choices.map((choice) =>
        choice.condition.offerId === condition.offerId
          ? {
              condition: { ...condition, confirmed: true, warranty: undefined },
              readyToUse: false,
            }
          : choice,
      )}
    />,
  );
  const option = screen.getByRole("radio", { name: /Montagem parcial/ });
  await user.click(option);
  screen.getByText(/Placa de vídeo, Refrigeração/);
  const checkbox = screen.getByRole("checkbox", { name: /Estou ciente/ });
  await user.click(checkbox);
  screen.getByRole("checkbox", { checked: true });
  await user.click(screen.getByRole("radio", { name: /Montado sem sistema/ }));
  expect(screen.queryByRole("checkbox")).toBeNull();
  await user.click(option);
  screen.getByRole("checkbox", { checked: false });
});

it("não oferece compra sem uma condição para aquela oferta", () => {
  render(<DesktopOffers offers={example().offers} choices={[]} />);
  screen.getByText("Sem oferta disponível");
  expect(screen.queryByRole("radio")).toBeNull();
});
