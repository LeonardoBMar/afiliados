import "server-only";
import { isDesktopModel } from "@/features/catalog/desktop-composition";
import { evaluatePurchaseModalities } from "@/features/recommendations/modality-evaluation";
import { guidedDesktopCatalog } from "./development-source";
import type { Catalog } from "@/features/catalog/schemas";
import type {
  GuidedDemoScenario,
  GuidedPurchaseRequest,
} from "@/features/guided-setup/schemas";
import type { ModalityDecision } from "@/features/recommendations/modality-schemas";

export async function evaluateGuidedModalities(
  catalog: Catalog,
  now: number,
  request: GuidedPurchaseRequest,
  scenario: GuidedDemoScenario,
): Promise<ModalityDecision> {
  const { desktops, ...desktopCatalog } = await guidedDesktopCatalog();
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
  const { readyOnly, ...answers } = request;
  return evaluatePurchaseModalities({
    catalog,
    desktopCatalog,
    now,
    request: answers,
    readyOnly,
    revisions: listings.map((item) => item.revision),
    baselines: listings.map((item) => item.baseline),
    conditions,
    evidence,
  });
}
