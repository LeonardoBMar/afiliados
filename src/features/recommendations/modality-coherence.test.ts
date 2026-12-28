import { expect, it } from "vitest";
import { evaluateDesktopReadiness } from "@/features/catalog/desktop-readiness";
import { modelSchema } from "@/features/catalog/schemas";
import {
  createAtlasCondition,
  createAtlasRevision,
} from "@/mocks/desktop-revision";
import { createProductCatalog } from "@/mocks/products";
import {
  classifyGuidedDesktopDelivery,
  computeVerifiedPartsTotal,
  isGuidedDesktopDeliveryCoherent,
} from "./modality-coherence";

it("preserva os motivos do catálogo e traduz apenas limitações da entrega para o Guiado", () => {
  const original = createAtlasCondition();
  const condition = {
    ...original,
    assembly: {
      status: "partial-assembly" as const,
      pendingInstallations: ["graphics" as const],
    },
    operatingSystem: {
      ...original.operatingSystem,
      usability: "requires-setup" as const,
    },
    bundle: { ...original.bundle, monitor: { status: "unknown" as const } },
  };
  const readiness = evaluateDesktopReadiness(
    createProductCatalog(),
    createAtlasRevision(),
    condition,
  );
  const delivery = classifyGuidedDesktopDelivery(readiness);
  expect(delivery).toEqual({
    readyToUse: false,
    readinessReasons: readiness.reasons,
    requiresInternalInstallation: true,
    limitations: [
      "requires-internal-installation",
      "os-requires-setup",
      "bundle-contents-unconfirmed",
    ],
  });
  const candidate = {
    ...condition,
    ...delivery,
    compositionKind: "exact" as const,
  };
  expect(isGuidedDesktopDeliveryCoherent(candidate)).toBe(true);
  expect(
    isGuidedDesktopDeliveryCoherent({ ...candidate, readinessReasons: [] }),
  ).toBe(false);
});

it("não promove uma oferta sem fonte a pronta para uso", () => {
  const condition = { ...createAtlasCondition(), source: undefined };
  const readiness = evaluateDesktopReadiness(
    createProductCatalog(),
    createAtlasRevision(),
    condition,
  );
  const delivery = classifyGuidedDesktopDelivery(readiness);
  expect(delivery.readyToUse).toBe(false);
  expect(delivery.readinessReasons).toEqual(["condition-source-missing"]);
  expect(
    isGuidedDesktopDeliveryCoherent({
      ...condition,
      ...delivery,
      compositionKind: "exact",
    }),
  ).toBe(false);
});

it("rejeita uma oferta atribuída a duas peças diferentes da mesma configuração", () => {
  const items = modelSchema.shape.role.options.map((role) => ({
    model: { id: role, role, included: [] },
    offers: [{ id: "oferta-" + role, pixCents: 1500 }],
  }));
  expect(computeVerifiedPartsTotal(items)).toBe(items.length * 1500);
  const conflict = items.map((item) => ({
    ...item,
    offers: [{ id: "duplicada", pixCents: 1500 }],
  }));
  expect(computeVerifiedPartsTotal(conflict)).toBeUndefined();
});
