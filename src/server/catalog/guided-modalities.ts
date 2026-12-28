import "server-only";
import { isDesktopModel } from "@/features/catalog/desktop-composition";
import { evaluatePurchaseModalities } from "@/features/recommendations/modality-evaluation";
import type { guidedDesktopCatalog } from "./development-source";
import type { Catalog } from "@/features/catalog/schemas";
import type {
  GuidedDemoScenario,
  GuidedPurchaseRequest,
} from "@/features/guided-setup/schemas";
import type { ModalityDecision } from "@/features/recommendations/modality-schemas";

export async function evaluateGuidedModalities(
  { catalog, now }: { catalog: Catalog; now: number },
  request: GuidedPurchaseRequest,
  scenario: GuidedDemoScenario,
  readDesktops?: typeof guidedDesktopCatalog,
): Promise<ModalityDecision> {
  const { readyOnly, ...answers } = request;
  const input = { catalog, now, request: answers, readyOnly };
  const snapshot = readDesktops
    ? await Promise.resolve()
        .then(readDesktops)
        .catch(() => null)
    : undefined;
  if (!snapshot)
    return evaluatePurchaseModalities({
      ...input,
      desktopReadFailed: snapshot === null,
      revisions: [],
      conditions: [],
      baselines: [],
      evidence: [],
    });
  const { desktops, ...desktopCatalog } = snapshot;
  const listings = ["available", "montagem-parcial", "falha-montado"].includes(
    scenario,
  )
    ? desktops
    : [];
  const conditions = listings.flatMap((item) => item.conditions);
  const first = conditions[0];
  if (first && scenario === "montagem-parcial")
    first.assembly = {
      status: "partial-assembly",
      pendingInstallations: ["graphics"],
      notes: "Placa de vídeo enviada fora do gabinete.",
    };
  if (first && scenario === "falha-montado") conditions.push(first);
  const evidence = listings.flatMap(({ revision: { desktopId, revision } }) => {
    const model = desktopCatalog.models.find((item) => item.id === desktopId);
    return isDesktopModel(model) && model.profiles?.length
      ? [{ desktopId, revision, profiles: model.profiles }]
      : [];
  });
  return evaluatePurchaseModalities({
    ...input,
    desktopCatalog,
    revisions: listings.map((item) => item.revision),
    baselines: listings.map((item) => item.baseline),
    conditions,
    evidence,
  });
}
