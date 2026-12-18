// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { retryRadar } from "./actions";
import { RadarRetry } from "./radar-retry";
import type { RadarResult } from "./schemas";

vi.mock("./actions", () => ({ retryRadar: vi.fn() }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

function setup(view: "all" | "highlights") {
  const user = userEvent.setup();
  render(<RadarRetry view={view} scenario="failure" />);
  const group = screen.getByRole("group", { name: "Resultados do Radar" });
  const scroll = vi.fn();
  group.scrollIntoView = scroll;
  const button = screen.getByRole("button", { name: "Tentar novamente" });
  const status = screen.getByRole("status");
  return { user, group, button, status, scroll };
}

it("bloqueia ativações durante a espera, anuncia nova falha e permite recuperar pelo teclado", async () => {
  const read = Promise.withResolvers<RadarResult>();
  const retry = vi
    .mocked(retryRadar)
    .mockReturnValueOnce(read.promise)
    .mockResolvedValueOnce({ status: "empty" });
  const { user, group, button, status, scroll } = setup("all");
  expect(status.textContent).toBe(
    "Não foi possível carregar as ofertas do Radar.",
  );
  await user.tab();
  await user.keyboard("{Enter}");
  expect(retry).toHaveBeenCalledWith({ view: "all" }, "failure");
  expect(status.textContent).toBe("Conferindo as ofertas do Radar…");
  expect(button.getAttribute("aria-disabled")).toBe("true");
  await user.keyboard("{Enter}");
  expect(retry).toHaveBeenCalledTimes(1);

  await act(async () => read.reject(new Error("Falha de leitura")));
  expect(status.textContent).toBe(
    "O Radar continua temporariamente indisponível.",
  );
  expect(button.getAttribute("aria-disabled")).toBe("false");
  expect(document.activeElement).toBe(button);
  expect(scroll).not.toHaveBeenCalled();

  await user.keyboard("{Enter}");
  expect(retry).toHaveBeenCalledTimes(2);
  await waitFor(() =>
    expect(status.textContent).toBe(
      "Nenhuma oferta válida disponível no momento.",
    ),
  );
  expect(button.isConnected).toBe(false);
  expect(screen.queryByRole("list")).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(group));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "start" });
});

it("substitui a tentativa por ofertas e foca o grupo com o anúncio de sucesso", async () => {
  const retry = vi.mocked(retryRadar).mockResolvedValueOnce({
    status: "available",
    cards: [
      {
        model: {
          id: "ssd",
          name: "SSD 1 TB",
          kind: "component",
          category: "storage",
        },
        offer: {
          id: "oferta-ssd",
          store: "Loja simulada",
          seller: "Loja simulada",
          directSale: true,
          fulfilledBy: "seller",
          affiliate: false,
          pixCents: 40000,
          checkedAt: "2026-12-13T14:00:00Z",
        },
        selection: "a".repeat(43),
      },
    ],
  });
  const { user, group, button, status, scroll } = setup("highlights");
  await user.click(button);
  expect(retry).toHaveBeenCalledExactlyOnceWith(
    { view: "highlights" },
    "failure",
  );
  await waitFor(() => expect(status.textContent).toBe("Ofertas carregadas."));
  expect(button.isConnected).toBe(false);
  expect(
    screen
      .getByRole("list", { name: "Ofertas por modelo" })
      .contains(screen.getByRole("heading", { name: "SSD 1 TB" })),
  ).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(group));
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "start" });
});
