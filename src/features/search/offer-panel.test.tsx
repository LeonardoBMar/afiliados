// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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
  vi.resetAllMocks();
});
it("recupera falha, avisa mudança e bloqueia saída após perder a oferta", async () => {
  const data = createProductCatalog();
  const check = createOfferCheck({
    load: async () => data,
    clock: catalogClock,
  });
  const user = userEvent.setup();
  vi.mocked(checkSearchOffer)
    .mockRejectedValueOnce(Error())
    .mockImplementation(check);
  const item = {
    id: "gpu-4060",
    name: "RTX 4060",
    kind: "component" as const,
    offerId: "oferta",
  };
  const { container } = render(
    <OfferPanel>
      <OfferButton item={item} />
    </OfferPanel>,
  );
  const dialog = container.querySelector("dialog")!;
  Object.assign(dialog, { showModal: () => dialog.setAttribute("open", "") });
  await user.click(screen.getByRole("button", { name: /Ver oferta/ }));
  await user.click(await screen.findByText("Tentar novamente"));
  const [first] = await screen.findAllByRole("button", { name: /Comprar/ });
  expect(screen.getByText("Ofertas atualizadas.")).toBe(document.activeElement);
  for (const offer of data.offers) offer.pixCents++;
  await user.click(first!);
  expect(await screen.findByText(/condições mudaram/)).toBe(
    document.activeElement,
  );
  for (const offer of data.offers) offer.active = false;
  await user.click(first!);
  expect(await screen.findByText(/Oferta indisponível/)).toBe(
    document.activeElement,
  );
  expect(screen.queryByText("Comprar")).toBeNull();
  expect(readSearchMetrics().counts.exit).toBeUndefined();
});
