// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createGuidedMetrics } from "./metrics";
import { readMetrics } from "./metrics-client";
import { useReport } from "./use-report";
vi.mock("./metrics-client", () => ({ readMetrics: vi.fn() }));
afterEach(cleanup);
it("troca de período cancela a leitura anterior e permite repetir após falha", async () => {
  const read = vi.mocked(readMetrics);
  const first =
    Promise.withResolvers<Awaited<ReturnType<typeof readMetrics>>>();
  read.mockReturnValueOnce(first.promise).mockRejectedValue(new Error("rede"));
  const { result } = renderHook(() => useReport("demo"));
  expect(read).toHaveBeenCalledWith("demo", "today", expect.any(AbortSignal));
  act(() => result.current.changePeriod("week"));
  expect(read.mock.calls[0]?.[2].aborted).toBe(true);
  await waitFor(() => expect(result.current.data.status).toBe("error"));
  const stale = createGuidedMetrics({
    now: () => new Date("2026-12-13T14:00:00Z"),
  }).summarize("today");
  await act(async () => first.resolve(stale));
  expect(result.current.data.status).toBe("error");
  act(() => result.current.refresh());
  expect(result.current.data.status).toBe("loading");
  expect(read).toHaveBeenLastCalledWith(
    "demo",
    "week",
    expect.any(AbortSignal),
  );
  expect(read).toHaveBeenCalledTimes(3);
  await waitFor(() => expect(result.current.data.status).toBe("error"));
});
