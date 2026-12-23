// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { readSearchMetrics } from "@/lib/search-metrics";
import { catalogClock } from "../../mocks/catalog";
import { createProductCatalog } from "../../mocks/products";
import { checkSearchOffer } from "./actions";
import { OfferButton, OfferPanel } from "./offer-panel";
import { createOfferCheck } from "./offers";
vi.mock("./actions", () => ({ checkSearchOffer: vi.fn() }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});
async function openOffers() {
  const data = createProductCatalog();
  const check = createOfferCheck({
    load: async () => data,
    clock: catalogClock,
  });
  const user = userEvent.setup();
  vi.mocked(checkSearchOffer).mockImplementation(check);
  const item = {
    id: "gpu-4060",
    name: "RTX 4060",
    kind: "component" as const,
    offerId: "oferta",
  };
  render(
    <OfferPanel>
      <OfferButton item={item} />
    </OfferPanel>,
  );
  const dialog = screen.getByRole("dialog", { hidden: true });
  Object.assign(dialog, { showModal: () => dialog.setAttribute("open", "") });
  await user.click(screen.getByRole("button", { name: /Ver oferta/ }));
  return { data, user, check };
}
it("recupera falha, avisa mudança e bloqueia saída após perder a oferta", async () => {
  vi.mocked(checkSearchOffer).mockRejectedValueOnce(Error());
  const { user, data } = await openOffers();
  await user.click(await screen.findByText("Tentar novamente"));
  const buy = await screen.findByRole("button", {
    name: "Comprar na Loja A (simulação)",
  });
  expect(await screen.findByText("Ofertas atualizadas.")).toBe(
    document.activeElement,
  );
  for (const offer of data.offers) offer.pixCents++;
  await user.click(buy);
  expect(await screen.findByText(/condições mudaram/)).toBe(
    document.activeElement,
  );
  for (const offer of data.offers) offer.active = false;
  await user.click(buy);
  expect(await screen.findByText(/Oferta indisponível/)).toBe(
    document.activeElement,
  );
  expect(screen.queryByText("Comprar")).toBeNull();
  expect(readSearchMetrics().counts.exit).toBeUndefined();
});

it("não contabiliza uma confirmação sem a escolha enviada", async () => {
  const { user } = await openOffers();
  const buy = await screen.findByRole("button", {
    name: "Comprar na Loja A (simulação)",
  });
  vi.mocked(checkSearchOffer).mockResolvedValueOnce({
    status: "confirmed",
    offers: [],
  });
  await user.click(buy);
  expect(readSearchMetrics().counts.exit).toBeUndefined();
  expect(await screen.findByRole("alert")).toBeTruthy();
});
it("descarta a confirmação assim que a pessoa pede para fechar", async () => {
  const { user, check } = await openOffers();
  const buy = await screen.findByRole("button", {
    name: "Comprar na Loja A (simulação)",
  });
  const gate = Promise.withResolvers<void>();

  vi.mocked(checkSearchOffer).mockImplementationOnce(async (input) => {
    await gate.promise;
    return check(input);
  });
  act(() => {
    buy.click();
    buy.click();
  });
  expect(checkSearchOffer).toHaveBeenCalledTimes(2);
  vi.spyOn(history, "back").mockImplementation(() => {});
  await user.click(screen.getByText("Fechar ofertas"));
  await act(async () => gate.resolve());
  expect(readSearchMetrics().counts.exit).toBeUndefined();
});
