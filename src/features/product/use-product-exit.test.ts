// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { readSearchMetrics } from "@/lib/search-metrics";
import { useProductExit } from "./use-product-exit";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

test("Produto restringe o destino e registra somente a abertura efetiva", async () => {
  const choice = { modelId: "cpu", offerId: "cpu-1" };
  const approval = {
    ...choice,
    status: "confirmed",
    destination: "/produto/saida-simulada",
    affiliate: false,
  };
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ ...approval, destination: "/modo-guiado/saida" }),
    )
    .mockResolvedValueOnce(Response.json(approval))
    .mockResolvedValueOnce(Response.json(approval));
  vi.stubGlobal("fetch", request);
  const open = vi.spyOn(window, "open").mockReturnValue(window);
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const { result } = renderHook(() => useProductExit(choice.modelId));
  await act(() => result.current.confirm(choice.offerId, false));
  expect(result.current.state?.status).toBe("failed");
  await act(() => result.current.confirm(choice.offerId, true));
  expect(result.current.state?.status).toBe("verified");
  expect(readSearchMetrics().counts.exit).toBeUndefined();
  expect(open).not.toHaveBeenCalled();
  await act(() => result.current.confirm(choice.offerId, false));
  act(() => result.current.cancel());
  expect(result.current.state?.status).toBe("opened");
  expect(open).toHaveBeenCalledTimes(1);
  expect(readSearchMetrics().counts.exit).toBe(1);
});
