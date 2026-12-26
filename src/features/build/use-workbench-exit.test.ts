// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useWorkbenchExit } from "./use-workbench-exit";

const choice = {
  modelId: "memory",
  quantity: 2,
  offerId: "memory-2",
  selection: "a".repeat(43),
};
const approval = { ...choice, status: "confirmed", affiliate: true };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("reconfere uma escolha individual e abre somente o destino simulado", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json(approval));
  vi.stubGlobal("fetch", request);
  const open = vi.spyOn(window, "open").mockReturnValue(window);
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  const { result } = renderHook(useWorkbenchExit);
  const body = { ...choice, scenario: "marketplace" } as const;
  await act(() => result.current.confirm(body, false));
  expect(request).toHaveBeenCalledWith(
    "/api/bancada/reconferencia",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify(body),
      cache: "no-store",
    }),
  );
  expect(open).toHaveBeenCalledTimes(1);
  expect(click.mock.contexts[0]).toMatchObject({
    pathname: "/produto/saida-simulada",
    search: "",
    rel: "sponsored noopener noreferrer",
  });
  expect(result.current.state).toEqual({
    offerId: choice.offerId,
    status: "opened",
  });
  act(() => result.current.cancel());
  expect(result.current.state).toBeUndefined();
});

test.each([
  { quantity: 1 },
  { selection: "b".repeat(43) },
  { modelId: "cpu" },
  { offerId: "another-offer" },
  { destination: "https://example.com" },
])("recusa uma aprovação divergente ou inválida %j", async (changes) => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce(Response.json({ ...approval, ...changes })),
  );
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { result } = renderHook(useWorkbenchExit);
  await act(() => result.current.confirm(choice, false));
  expect(open).not.toHaveBeenCalled();
  expect(result.current.state?.status).toBe("failed");
});

test("mostra as condições alteradas somente para a oferta escolhida", async () => {
  const offer = {
    id: choice.offerId,
    store: "Loja",
    seller: "Outro vendedor",
    directSale: false,
    fulfilledBy: "platform",
    pixCents: 25_000,
    affiliate: true,
    checkedAt: "2026-12-10T12:00:00Z",
  };
  const changed = {
    status: "changed",
    reason: "seller",
    selection: "b".repeat(43),
    offer,
  };
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json(changed))
    .mockResolvedValueOnce(
      Response.json({ ...changed, offer: { ...offer, id: "other" } }),
    );
  vi.stubGlobal("fetch", request);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { result } = renderHook(useWorkbenchExit);
  await act(() => result.current.confirm(choice, false));
  expect(result.current.state).toEqual({ ...changed, offerId: choice.offerId });
  await act(() => result.current.confirm(choice, false));
  expect(result.current.state?.status).toBe("failed");
  expect(open).not.toHaveBeenCalled();
});

test.each(["cancel", "popstate", "pagehide", "unmount"])(
  "descarta a resposta tardia após %s e bloqueia uma segunda compra durante a espera",
  async (event) => {
    const pending = Promise.withResolvers<Response>();
    const request = vi.fn().mockReturnValueOnce(pending.promise);
    vi.stubGlobal("fetch", request);
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    const { result, unmount } = renderHook(useWorkbenchExit, {
      reactStrictMode: true,
    });
    act(() => {
      void result.current.confirm(choice, false);
      void result.current.confirm({ ...choice, offerId: "other" }, false);
    });

    expect(request).toHaveBeenCalledTimes(1);
    expect(result.current.state?.status).toBe("pending");
    act(() => {
      if (event === "cancel") result.current.cancel();
      else if (event === "unmount") unmount();
      else window.dispatchEvent(new Event(event));
    });
    expect(request.mock.calls[0]?.[1].signal.aborted).toBe(true);
    await act(async () => pending.resolve(Response.json(approval)));
    expect(open).not.toHaveBeenCalled();
    if (event !== "unmount") expect(result.current.state).toBeUndefined();
  },
);

test("falha, reconfere sem abrir e só tenta a nova aba em nova ação", async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(new Error("Falha de rede"))
    .mockResolvedValueOnce(Response.json(approval))
    .mockResolvedValueOnce(Response.json(approval))
    .mockResolvedValueOnce(Response.json({ status: "unavailable" }));
  vi.stubGlobal("fetch", request);
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { result } = renderHook(useWorkbenchExit);
  await act(() => result.current.confirm(choice, false));
  expect(result.current.state?.status).toBe("failed");
  await act(() => result.current.confirm(choice, true));
  expect(result.current.state?.status).toBe("verified");
  expect(open).not.toHaveBeenCalled();
  await act(() => result.current.confirm(choice, false));
  expect(result.current.state?.status).toBe("blocked");
  await act(() => result.current.confirm(choice, true));
  expect(result.current.state?.status).toBe("unavailable");
  expect(open).toHaveBeenCalledTimes(1);
});
