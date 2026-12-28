import { compareId, isApprovedOffer } from "./availability";
import {
  desktopRevisionContextSchema,
  isDesktopModel,
} from "./desktop-composition";
import { selectDesktopOffers } from "./desktop-evaluation";
import { compositionLabels, confirmedDesktopProfiles } from "./desktop-facts";
import { indexDesktopOfferConditions } from "./desktop-offer-conditions";
import { gameLabels, profileLabel } from "./profile-labels";
import { profileKey } from "./schemas";
import type { DesktopModel, DesktopRevision } from "./desktop-composition";
import type { DesktopOfferCondition } from "./desktop-offer-conditions";
import type { ProductCatalog } from "./products";

type Attributes = Partial<
  Record<
    | "cpu"
    | "gpu"
    | "ram"
    | "armazenamento"
    | "composicao"
    | "finalidade"
    | "desempenho",
    string[]
  >
>;
function requiredHardware({ technical }: DesktopModel) {
  return [
    ["cpu", "cpu", technical?.processor?.value],
    ["graphics", "gpu", technical?.graphics?.value],
    ["memory", "ram", technical?.memory?.value],
    ["storage", "armazenamento", technical?.storage?.value],
    ["powerSupply", undefined, undefined],
    ["motherboard", undefined, undefined],
  ] as const;
}

function hardwareAttributes(
  catalog: ProductCatalog,
  desktop: DesktopModel,
  revision: DesktopRevision,
  integrated: boolean,
) {
  const { items, gaps, kind } = revision.composition;
  const names = new Map(catalog.models.map((model) => [model.id, model.name]));
  const attributes: Attributes = { composicao: [compositionLabels[kind]] };
  const documented = new Set(
    gaps.filter((gap) => gap.source && gap.summary).map((gap) => gap.role),
  );
  const references = items.map((item) => ({
    role: item.role,
    name: names.get(item.modelId),
  }));
  if (integrated)
    references.push({ role: "graphics", name: "Vídeo integrado" });
  for (const [role, facet, fallback] of requiredHardware(desktop)) {
    const values = references.flatMap((entry) =>
      entry.role === role && entry.name ? [entry.name] : [],
    );
    if (!values.length && fallback) values.push(fallback);
    if (!values.length && !documented.has(role)) return;
    if (facet && values.length) attributes[facet] = [...new Set(values)];
  }
  return attributes;
}

function hasSoldOutOffer(
  catalog: ProductCatalog,
  revision: DesktopRevision,
  conditions: readonly DesktopOfferCondition[],
  now: number,
) {
  const resolve = indexDesktopOfferConditions(catalog, [revision], conditions);
  return conditions.some(({ offerId }) => {
    const row = resolve(offerId);
    if (!row || row.offer.inStock) return false;
    const { status } = row.condition.assembly;
    return (
      status !== "unconfirmed" &&
      status !== "separate-parts" &&
      isApprovedOffer({ ...row.offer, inStock: true }, now, row.seller)
    );
  });
}

type DiscoveryInput = {
  catalog: ProductCatalog;
  revision: DesktopRevision;
  conditions: readonly DesktopOfferCondition[];
  now: number;
  baseline?: DesktopRevision;
};
export function discoverDesktop({
  catalog,
  revision,
  conditions,
  now,
  baseline,
}: DiscoveryInput) {
  const model = catalog.models.find((item) => item.id === revision.desktopId);
  if (
    !isDesktopModel(model) ||
    model.status !== "published" ||
    revision.status !== "published"
  )
    return;
  const context = desktopRevisionContextSchema(catalog).safeParse(revision);
  if (!context.success) return;
  const attributes = hardwareAttributes(
    catalog,
    model,
    context.data.revision,
    context.data.composition.integratedGraphics,
  );
  if (!attributes) return;
  const { offers } = selectDesktopOffers({
    catalog,
    desktopId: model.id,
    revision: revision.revision,
    revisions: [revision],
    conditions,
    now,
  });
  if (!offers.length && !hasSoldOutOffer(catalog, revision, conditions, now))
    return;
  const profiles = [
    ...confirmedDesktopProfiles(model, revision, baseline),
  ].sort((a, b) => compareId(profileKey(a), profileKey(b)));
  const games = profiles.flatMap((profile) =>
    profile.purpose === "study-work" ? [] : [profile.game],
  );
  if (profiles.length) attributes.finalidade = profiles.map(profileLabel);
  const measurements = profiles.flatMap((profile) => {
    if (profile.purpose === "study-work" || !profile.benchmark) return [];
    const { preset, fps } = profile.benchmark;
    return [
      `${gameLabels[profile.game]} · ${profile.resolution} · ${preset} · ${fps.toLocaleString("pt-BR")} FPS`,
    ];
  });
  if (measurements.length) attributes.desempenho = measurements;
  return { offers, attributes, games: [...new Set(games)] };
}
