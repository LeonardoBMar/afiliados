// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { presentUnitOffers } from "@/features/catalog/present-offer";
import { createDesktopMarket } from "@/mocks/desktop-offers";
import { DesktopOffers } from "./desktop-offers";
import { ExitScope } from "./exit-scope";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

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
  const announcement = screen
    .getByRole("heading", { name: /Oferta de .*4\.490,00/ })
    .closest('[aria-live="polite"]');
  screen.getByText(/Requer instalação do sistema/);
  screen.getByText(/Monitor · não confirmado/);
  screen.getByText(/Teclado · incluído.*USB/);
  screen.getByText(/Mouse · incluído/);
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
  expect(announcement?.contains(screen.getByText(/Windows 11 Home/))).toBe(
    true,
  );
  expect(second.closest("label")?.textContent).toMatch(/4\.750,00/);
  screen.getByText("Pronto para usar");
  screen.getByText(
    /Monitor · não incluído.*Teclado · não incluído.*Mouse · não incluído/,
  );
  expect(screen.queryByText(/USB/)).toBeNull();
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
    <ExitScope modelId="atlas-g">
      <DesktopOffers
        offers={offers}
        choices={choices.map((choice) =>
          choice.condition.offerId === condition.offerId
            ? {
                condition: {
                  ...condition,
                  confirmed: true,
                  warranty: undefined,
                },
                readyToUse: false,
              }
            : choice,
        )}
      />
    </ExitScope>,
  );
  const option = screen.getByRole("radio", { name: /Montagem parcial/ });
  await user.click(option);
  screen.getByText(/Placa de vídeo, Refrigeração/);
  const checkbox = screen.getByRole("checkbox", { name: /Estou ciente/ });
  const buy = screen.getByRole("button", { name: /Simular compra/ });
  expect(buy.getAttribute("aria-disabled")).toBe("true");
  await user.click(checkbox);
  expect(buy.getAttribute("aria-disabled")).toBe("false");
  screen.getByRole("checkbox", { checked: true });
  await user.click(screen.getByRole("radio", { name: /Montado sem sistema/ }));
  expect(screen.queryByRole("checkbox")).toBeNull();
  await user.click(option);
  screen.getByRole("checkbox", { checked: false });
  expect(
    screen
      .getByRole("button", { name: /Simular compra/ })
      .getAttribute("aria-disabled"),
  ).toBe("true");
});

it("não oferece compra sem uma condição para aquela oferta", () => {
  render(<DesktopOffers offers={example().offers} choices={[]} />);
  screen.getByText("Sem oferta disponível");
  expect(screen.queryByRole("radio")).toBeNull();
});

it("bloqueia a composição antiga em todos os vendedores após mudança técnica", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ status: "changed", reason: "variant" }),
      ),
  );
  render(
    <ExitScope modelId="atlas-g" scenario="troca-variante">
      <DesktopOffers {...example()} />
    </ExitScope>,
  );
  await user.click(screen.getByRole("button", { name: /Simular compra/ }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toMatch(/composição/);
  expect(document.activeElement).toBe(alert);
  await user.click(
    screen.getByRole("radio", { name: /Montado e configurado/ }),
  );
  expect(screen.queryByRole("button", { name: /Simular compra/ })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Rever ofertas" }).getAttribute("href"),
  ).toContain("atual-variante#ofertas");
});

it("repete a conferência após falha de rede e abre uma única aba por compra", async () => {
  const user = userEvent.setup();
  const approval = {
    status: "confirmed",
    modelId: "atlas-g",
    offerId: "oferta-atlas-g-orbital",
    affiliate: false,
    destination: "/produto/saida-simulada",
  };
  const request = vi
    .fn()
    .mockRejectedValueOnce(new TypeError("Falha de rede"))
    .mockResolvedValueOnce(Response.json(approval))
    .mockResolvedValueOnce(Response.json(approval));
  vi.stubGlobal("fetch", request);
  const open = vi.spyOn(window, "open").mockReturnValue(window);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(
    <ExitScope modelId="atlas-g">
      <DesktopOffers {...example()} />
    </ExitScope>,
  );
  const buy = screen.getByRole("button", { name: /Simular compra/ });
  await user.click(buy);
  await screen.findByText(/Não foi possível conferir/);
  await user.click(screen.getByRole("button", { name: /Conferir novamente/ }));
  await screen.findByText(/Oferta conferida/);
  expect(open).not.toHaveBeenCalled();
  await user.dblClick(buy);
  await screen.findByText(/Saída simulada aberta/);
  expect(request).toHaveBeenCalledTimes(3);
  expect(open).toHaveBeenCalledTimes(1);
});
