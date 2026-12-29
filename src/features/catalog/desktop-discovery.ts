import { compareId } from "./availability";
import {
  desktopRevisionContextSchema,
  isDesktopModel,
} from "./desktop-composition";
import { desktopMarket } from "./desktop-evaluation";
import {
  componentLabel,
  compositionLabels,
  confirmedDesktopProfiles,
} from "./desktop-facts";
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

// Uma série declarada (ex. RTX) pode coexistir com o modelo, nunca um número parcial.
function confirmedGraphicsLabel(names: string[], label: string) {
  return (
    /^[A-Za-z]+$/.test(label) &&
    names.some((name) => name.split(/\s+/).includes(label))
  );
}

function hardwareAttributes(
  catalog: ProductCatalog,
  desktop: DesktopModel,
  revision: DesktopRevision,
  integrated: boolean,
) {
  const { items, kind } = revision.composition;
  const names = new Map(catalog.models.map((model) => [model.id, model.name]));
  const attributes: Attributes = { composicao: [compositionLabels[kind]] };
  const hardware: Partial<
    Record<"ram" | "armazenamento" | "cpu" | "gpu", string>
  > = {};
  const references = items.map((item) => ({
    role: item.role,
    quantity: item.quantity,
    name: names.get(item.modelId),
  }));
  if (integrated)
    references.push({ role: "graphics", quantity: 1, name: "Vídeo integrado" });
  for (const [role, facet, fallback] of requiredHardware(desktop)) {
    const parts = references.filter((entry) => entry.role === role);
    const values = parts.flatMap((entry) => (entry.name ? [entry.name] : []));
    const labels = parts.flatMap((entry) =>
      entry.name ? [componentLabel(entry.name, entry.quantity)] : [],
    );
    if (
      fallback &&
      (!values.length ||
        (facet === "gpu" && confirmedGraphicsLabel(values, fallback)))
    )
      values.push(fallback);
    if (!values.length) return;
    if (facet) {
      attributes[facet] = [...new Set(values)];
      hardware[facet] = labels.length ? labels.sort().join(" · ") : fallback;
    }
  }
  return { attributes, hardware };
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
  const specs = hardwareAttributes(
    catalog,
    model,
    context.data.revision,
    context.data.composition.integratedGraphics,
  );
  if (!specs) return;
  const { attributes, hardware } = specs;
  const { offers, identified } = desktopMarket({
    catalog,
    desktopId: model.id,
    revision: revision.revision,
    revisions: [revision],
    conditions,
    now,
  });
  if (!identified) return;
  const profiles = [
    ...confirmedDesktopProfiles(catalog, model, revision, baseline),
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
  return { offers, attributes, hardware, games: [...new Set(games)] };
}
