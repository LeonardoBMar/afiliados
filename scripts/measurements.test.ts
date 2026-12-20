import { expect, it, vi } from "vitest";
import { measureAgainstBaseline } from "./measurements";

it("repete uma regressão uma única vez nas mesmas condições e relata diferenças", async () => {
  const baseline = { p95: 50, errors: 0 };
  const run = vi
    .fn()
    .mockResolvedValueOnce({ p95: 53, errors: 0 })
    .mockResolvedValue({ p95: 54, errors: 1 });
  expect(await measureAgainstBaseline(run, baseline)).toEqual([
    { p95: 53, errors: 0, deltaP95: 3, deltaErrors: 0 },
    { p95: 54, errors: 1, deltaP95: 4, deltaErrors: 1 },
  ]);
  expect(run).toHaveBeenCalledTimes(2);
});
it("dispensa nova rodada se não houver regressão e reage também a erro isolado", async () => {
  const baseline = { p95: 50, errors: 0 };
  expect(
    await measureAgainstBaseline(async () => baseline, baseline),
  ).toHaveLength(1);
  expect(
    await measureAgainstBaseline(
      async () => ({ p95: 45, errors: 1 }),
      baseline,
    ),
  ).toHaveLength(2);
});
