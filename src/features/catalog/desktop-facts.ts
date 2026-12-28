import { evaluateBuildCompatibility } from "./build-evaluation";
import { categoryLabels } from "./category-labels";
import { isDesktopModel } from "./desktop-composition";
import { isRevisionEvidenceValid } from "./desktop-revision";
import { gameLabels, priorityLabels, profileLabel } from "./profile-labels";
import { isSimulatedReference } from "./references";
import type { DesktopRevision } from "./desktop-composition";
import type { ProductCatalog } from "./products";

export const compositionLabels = {
  exact: "Composição exata",
  partial: "Composição parcial",
  variable: "Composição variável",
};
export type DesktopFacts = {
  revision: number;
  composition: string;
  components: { id: string; label: string; value: string }[];
  expansion: string;
  performance: string;
};

export function componentLabel(name: string, quantity: number) {
  return quantity > 1 ? `${quantity} × ${name}` : name;
}

export function desktopFacts(
  catalog: ProductCatalog,
  revision: DesktopRevision,
  baseline?: DesktopRevision,
): DesktopFacts {
  const { selected, slots, model, eligible } = assessDesktop(catalog, revision);
  const { kind } = revision.composition;
  const total = slots.motherboard?.memorySlots;
  const expansion =
    slots.status === "satisfied" && total && "value" in total
      ? `${slots.requiredSlots} de ${total.value} slots de memória ocupados. Confira o suporte da placa-mãe e do processador antes de ampliar a RAM.`
      : "Expansão de memória não confirmada.";
  return {
    revision: revision.revision,
    composition: compositionLabels[kind],
    components: [
      ...selected.map(({ model, quantity }) => ({
        id: `model-${model.id}`,
        label: categoryLabels[model.role],
        value: componentLabel(model.name, quantity),
      })),
      ...revision.composition.gaps.map((gap) => ({
        id: `gap-${gap.role}`,
        label: categoryLabels[gap.role],
        value: [
          gap.kind === "variable" ? "Modelo variável" : "Modelo não informado",
          gap.summary,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    ],
    expansion,
    performance: performanceSummary(
      eligible ? applicableProfiles(model, revision, baseline) : [],
    ),
  };
}
function assessDesktop(catalog: ProductCatalog, revision: DesktopRevision) {
  const models = new Map(catalog.models.map((model) => [model.id, model]));
  const { items } = revision.composition;
  const selected = items.map(({ modelId, role, quantity }) => {
    const model = models.get(modelId);
    if (!model || !("role" in model) || model.role !== role)
      throw new Error("Componente da revisão não identificado");
    return { model, quantity };
  });
  const {
    summary,
    evidence: { slots },
  } = evaluateBuildCompatibility({
    items: selected,
    inclusions: revision.inclusions,
  });
  const eligible =
    summary.conflicts === 0 &&
    selected.every(
      ({ model }, index) =>
        model.hardwareRevision === items[index]?.hardwareRevision,
    );
  return { selected, slots, model: models.get(revision.desktopId), eligible };
}
export function confirmedDesktopProfiles(
  catalog: ProductCatalog,
  model: ProductCatalog["models"][number] | undefined,
  revision: DesktopRevision,
  baseline?: DesktopRevision,
) {
  const profiles = applicableProfiles(model, revision, baseline);
  return profiles.length && assessDesktop(catalog, revision).eligible
    ? profiles
    : [];
}

function applicableProfiles(
  model: ProductCatalog["models"][number] | undefined,
  revision: DesktopRevision,
  baseline?: DesktopRevision,
) {
  if (
    !baseline ||
    !isDesktopModel(model) ||
    !model.profiles?.length ||
    revision.composition.kind !== "exact"
  )
    return [];
  const evidence = {
    desktopId: model.id,
    revision: baseline.revision,
    profiles: model.profiles,
  };
  if (!isRevisionEvidenceValid(evidence, revision, baseline)) return [];
  return model.profiles;
}
function performanceSummary(profiles: ReturnType<typeof applicableProfiles>) {
  const unavailable =
    "Adequação e desempenho não verificados para esta revisão.";

  if (!profiles.length) return unavailable;
  return profiles
    .map((profile) => {
      if (profile.purpose === "study-work")
        return [
          isSimulatedReference(profile) ? "Avaliação simulada" : "Avaliação",
          profileLabel(profile),
          profile.rationale,
        ].join(" · ");
      const { benchmark } = profile;
      const simulated =
        isSimulatedReference(profile) ||
        (benchmark && isSimulatedReference(benchmark));
      const label = simulated ? "Avaliação simulada" : "Avaliação";
      const measurement = benchmark
        ? `${benchmark.fps.toLocaleString("pt-BR")} FPS em média (${benchmark.preset})`
        : "Sem medição de FPS";
      return `${label} para ${gameLabels[profile.game]} · ${profile.resolution} · ${priorityLabels[profile.priority]} · ${measurement}. ${profile.rationale}`;
    })
    .join(" ");
}
