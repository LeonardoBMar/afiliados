// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { verifyRadarSelection } from "./actions";
import { OfferTerms } from "./offer-terms";
import type { RadarCard } from "./schemas";
vi.mock("./actions", () => ({ verifyRadarSelection: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const initial: RadarCard = {
  model: {
    id: "ssd",
    name: "SSD 1 TB",
    kind: "component",
    category: "storage",
  },
  offer: {
    id: "oferta-ssd",
    store: "Loja simulada",
    seller: "Vendedor simulado",
    directSale: false,
    fulfilledBy: "platform",
    affiliate: true,
    pixCents: 40000,
    checkedAt: "2026-12-13T14:00:00Z",
  },
  referenceCents: 50000,
  selection: "a".repeat(43),
};
it("identifica entrega pela plataforma mesmo quando vendedor e loja têm o mesmo nome", () => {
  render(
    <OfferTerms
      initial={{
        ...initial,
        offer: { ...initial.offer, seller: initial.offer.store },
      }}
      category="Armazenamento"
      scenario="price-change"
    />,
  );
  expect(
    screen.getByText("Vendido por Loja simulada. Entregue por Loja simulada"),
  ).toBeTruthy();
});
function start() {
  render(
    <OfferTerms
      initial={initial}
      category="Armazenamento"
      scenario="price-change"
    />,
  );
  const trigger = screen.getByRole("button", {
    name: "Ver oferta de SSD 1 TB na Loja simulada",
  });
  fireEvent.click(trigger);
  return trigger;
}
it("exige nova escolha com o identificador atualizado e bloqueia após confirmar", async () => {
  const card = {
    ...initial,
    offer: { ...initial.offer, pixCents: 42000 },
    selection: "b".repeat(43),
  };
  const verify = vi
    .mocked(verifyRadarSelection)
    .mockResolvedValueOnce({ status: "changed", card })
    .mockResolvedValueOnce({ status: "confirmed" });
  const button = start();
  expect(
    screen.getByRole("button", {
      description: /Vendido por Vendedor simulado.*Entregue por Loja simulada/,
    }),
  ).toBe(button);
  await screen.findByText("Escolher oferta atualizada");
  expect(screen.getByText(/420,00/)).toBeTruthy();
  expect(verify).toHaveBeenCalledTimes(1);
  fireEvent.click(button);
  await waitFor(() =>
    expect(screen.getByRole("status").textContent).toContain(
      "Demonstração concluída",
    ),
  );
  expect(verify).toHaveBeenLastCalledWith(
    { modelId: "ssd", selection: card.selection },
    "price-change",
  );
  fireEvent.click(button);
  expect(verify).toHaveBeenCalledTimes(2);
});
it("não rouba o foco quando a oferta muda depois que a pessoa saiu do botão", async () => {
  const response =
    Promise.withResolvers<Awaited<ReturnType<typeof verifyRadarSelection>>>();
  vi.mocked(verifyRadarSelection).mockReturnValueOnce(response.promise);
  render(<button>Outro controle</button>);
  const button = start();
  button.focus();
  await screen.findByText("Conferindo…");
  const other = screen.getByRole("button", { name: "Outro controle" });
  other.focus();
  response.resolve({
    status: "changed",
    card: { ...initial, offer: { ...initial.offer, pixCents: 42000 } },
  });
  await screen.findByText("Escolher oferta atualizada");
  expect(document.activeElement).toBe(other);
});

it("retira preço e indicação de queda ao perder a oferta", async () => {
  vi.mocked(verifyRadarSelection).mockResolvedValueOnce({
    status: "unavailable",
  });
  const button = start();
  expect(screen.getByText("Queda de preço")).toBeTruthy();
  await screen.findByText("Esta oferta ficou indisponível.");
  expect(screen.queryByText(/400,00/)).toBeNull();
  expect(screen.queryByText("Queda de preço")).toBeNull();
  expect(button.getAttribute("aria-disabled")).toBe("true");
});
