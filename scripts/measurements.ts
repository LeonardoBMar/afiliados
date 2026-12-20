type Measurement = { p95: number; errors: number };
export async function measureAgainstBaseline(
  run: () => Promise<Measurement>,
  baseline: Measurement,
) {
  async function attempt() {
    const value = await run();
    return {
      ...value,
      deltaP95: value.p95 - baseline.p95,
      deltaErrors: value.errors - baseline.errors,
    };
  }
  const first = await attempt();
  return first.deltaP95 > 0 || first.deltaErrors > 0
    ? [first, await attempt()]
    : [first];
}
