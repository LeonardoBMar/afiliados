import type { GuidedDemoScenario } from "@/features/guided-setup/schemas";

export const referenceTime = "2026-12-13T15:00:00Z";
export function catalogClock() {
  return new Date(referenceTime);
}
export function usesExpirationBoundary(scenario: GuidedDemoScenario) {
  return (
    scenario === "offer-expires-on-exit" ||
    scenario === "offer-before-expiry-on-exit"
  );
}

export function guidedDemoClock(
  scenario: GuidedDemoScenario,
  stage: "initial" | "exit",
) {
  const now = catalogClock();
  if (scenario === "offer-expires-on-exit" && stage === "exit") return now;
  if (scenario === "promotion-ends-on-exit" && stage === "initial")
    return new Date(now.getTime() - 1);
  if (usesExpirationBoundary(scenario)) return new Date(now.getTime() - 1);
  return now;
}
