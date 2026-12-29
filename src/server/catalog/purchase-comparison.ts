import "server-only";
import { shareBenchmarkProtocol } from "@/features/catalog/availability";
import { categoryLabels } from "@/features/catalog/category-labels";
import { deliveryLabel } from "@/features/catalog/desktop-comparison";
import { desktopFacts } from "@/features/catalog/desktop-facts";
import { systemLabel } from "@/features/catalog/desktop-labels";
import { desktopBundleSlotSchema } from "@/features/catalog/desktop-offer-conditions";
import { classifyHardware } from "@/features/catalog/hardware-comparison";
import type { guidedDesktopCatalog } from "./development-source";
import type { Catalog } from "@/features/catalog/schemas";
import type { GuidedChoice } from "@/features/guided-setup/schemas";
import type {
  DesktopRecommendationCandidate,
  ModalityDecision,
} from "@/features/recommendations/modality-schemas";

const contents = {
  included: "incluído",
  excluded: "à parte",
  unknown: "não confirmado",
};
export function purchaseComparison(
  { modalities: { desktop, parts } }: ModalityDecision,
  snapshot: Awaited<ReturnType<typeof guidedDesktopCatalog>>,
  catalog: Catalog,
): GuidedChoice["comparison"] {
  if (desktop.status !== "recommended" || parts.status !== "recommended")
    return;
  const pc = desktop.desktop;
  const listing = snapshot.desktops.find(
    ({ revision }) =>
      revision.desktopId === pc.id && revision.revision === pc.revision,
  );
  if (!listing) return;
  const { revision, baseline, conditions } = listing;
  const condition = conditions.find((item) => item.offerId === pc.offer.id);
  if (!condition?.source) return;
  const { profile, items } = parts.configuration;
  const components = desktopFacts(snapshot, revision, baseline).components.map(
    ({ label, value }) => ({ label, value }),
  );
  return {
    level:
      revision.composition.kind === "exact"
        ? hardwareLevel(revision.composition.items, items, catalog, snapshot)
        : "goal",
    components,
    delivery: deliveryLabel(pc.assembly),
    system: systemLabel(pc.operatingSystem),
    warranty: condition.warranty,
    peripherals: desktopBundleSlotSchema.options
      .map(
        (slot) => `${categoryLabels[slot]} ${contents[pc.bundle[slot].status]}`,
      )
      .join(" · "),
    methodology: pc.profile.methodology,
    date: pc.profile.date,
    measurement: comparableFps(pc.profile, profile),
  };
}

function hardwareLevel(
  desktop: Parameters<typeof classifyHardware>[0],
  items: Extract<
    ModalityDecision["modalities"]["parts"],
    { status: "recommended" }
  >["configuration"]["items"],
  catalog: Catalog,
  snapshot: Awaited<ReturnType<typeof guidedDesktopCatalog>>,
) {
  const selected = items.map(({ model, quantity }) => ({
    modelId: model.id,
    role: model.role,
    quantity,
    hardwareRevision: catalog.models.find((entry) => entry.id === model.id)
      ?.hardwareRevision,
  }));
  const disks = [...catalog.models, ...snapshot.models].filter(
    (model) => "role" in model && model.role === "storage",
  );
  return classifyHardware(desktop, disks, selected);
}

function comparableFps(
  desktop: DesktopRecommendationCandidate["profile"],
  parts: DesktopRecommendationCandidate["profile"],
) {
  if (desktop.purpose === "study-work" || parts.purpose === "study-work")
    return;
  const a = desktop.benchmark;
  const b = parts.benchmark;
  if (a && b && shareBenchmarkProtocol(a, b))
    return { desktop: a.fps, parts: b.fps };
}
