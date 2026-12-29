import "server-only";
import { isDesktopModel } from "@/features/catalog/desktop-composition";
import { desktopExitSnapshot } from "@/features/catalog/desktop-exit";
import { evaluatePurchaseModalities } from "@/features/recommendations/modality-evaluation";
import { purchaseComparison } from "./purchase-comparison";
import type { guidedDesktopCatalog } from "./development-source";
import type { DesktopExitSnapshot } from "@/features/catalog/desktop-exit";
import type { Catalog } from "@/features/catalog/schemas";
import type {
  GuidedChoice,
  GuidedDemoScenario,
  GuidedPurchaseRequest,
} from "@/features/guided-setup/schemas";
import type { ModalityDecision } from "@/features/recommendations/modality-schemas";

export async function evaluateGuidedModalities(
  {
    catalog,
    now,
    previous,
  }: { catalog: Catalog; now: number; previous?: DesktopExitSnapshot },
  request: GuidedPurchaseRequest,
  scenario: GuidedDemoScenario,
  readDesktops?: typeof guidedDesktopCatalog,
): Promise<
  ModalityDecision &
    Pick<GuidedChoice, "comparison"> & { desktopSnapshot?: DesktopExitSnapshot }
> {
  const { readyOnly, ...answers } = request;
  const input = { catalog, now, request: answers, readyOnly };
  const snapshot = readDesktops
    ? await Promise.resolve()
        .then(() => readDesktops(scenario))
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
  const { listings, conditions, evidence, desktopCatalog } = desktopSources(
    snapshot,
    previous && scenario === "falha-montado" ? "available" : scenario,
  );
  const decision = evaluatePurchaseModalities({
    ...input,
    desktopCatalog,
    revisions: listings.map((item) => item.revision),
    baselines: listings.map((item) => item.baseline),
    conditions,
    evidence,
  });
  const selected = selectedOffer(decision.modalities.desktop, previous);
  return {
    ...decision,
    desktopSnapshot: selected
      ? desktopExitSnapshot(
          desktopCatalog,
          listings.find((item) => item.revision.desktopId === selected.id),
          selected.offer.id,
          now,
        )
      : undefined,
    comparison: previous
      ? undefined
      : purchaseComparison(decision, snapshot, catalog),
  };
}

function desktopSources(
  snapshot: Awaited<ReturnType<typeof guidedDesktopCatalog>>,
  scenario: GuidedDemoScenario,
) {
  const { desktops, ...desktopCatalog } = snapshot;
  const listings = [
    "available",
    "montagem-parcial",
    "falha-montado",
    "comparar-compras",
  ].includes(scenario)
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
  return { listings, conditions, evidence, desktopCatalog };
}

function selectedOffer(
  result: ModalityDecision["modalities"]["desktop"],
  previous?: DesktopExitSnapshot,
) {
  if (previous)
    return { id: previous.revision.desktopId, offer: previous.row.offer };
  if (result.status === "recommended") return result.desktop;
}
