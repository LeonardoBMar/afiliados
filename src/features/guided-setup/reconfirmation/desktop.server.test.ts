import { expect, it, vi } from "vitest";
import { catalogClock } from "@/mocks/catalog-clock";
import {
  developmentCatalog,
  guidedDesktopCatalog,
} from "@/server/catalog/development-source";
import { createGuidedConsultationAction } from "../consultation/consultation.server";
import { createGuidedQuoteStore } from "./reconfirmation.server";
import { checkGuidedDesktop } from "./desktop.server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

async function consultation(
  scenario: "available" | "montagem-parcial" = "available",
) {
  const quotes = createGuidedQuoteStore(catalogClock);
  const read = createGuidedConsultationAction(
    developmentCatalog,
    quotes,
    catalogClock,
    guidedDesktopCatalog,
  );
  const scope = crypto.randomUUID();
  const submission = {
    attemptId: crypto.randomUUID(),
    request: {
      game: "cs2",
      priority: "fluidez",
      resolution: "1080p",
      budgetCents: 475_000,
    },
  } as const;
  const result = await read(scope, submission, scenario);
  if (!("choice" in result) || result.choice?.desktop.status !== "recommended")
    throw new Error("PC não apresentado");
  const { id, offer, revisionToken } = result.choice.desktop.desktop;
  const input = {
    scope,
    scenario,
    submission,
    desktopId: id,
    offerId: offer.id,
    revisionToken,
  };
  const signal = new AbortController().signal;
  return { input, signal, quotes };
}
it("vincula a saída ao PC e às respostas confirmadas sem aceitar preço do navegador", async () => {
  const { input, signal, quotes } = await consultation();
  expect(await checkGuidedDesktop(input, signal, quotes)).toMatchObject({
    status: "approved",
    modelId: input.desktopId,
    offerId: input.offerId,
    revisionToken: input.revisionToken,
    destination: "/modo-guiado/saida",
  });
  for (const change of [
    { offerId: "outra" },
    { desktopId: "outro" },
    { scope: crypto.randomUUID() },
    { pixCents: 1 },
    {
      submission: {
        ...input.submission,
        request: { ...input.submission.request, budgetCents: 500_000 },
      },
    },
  ]) {
    expect(
      await checkGuidedDesktop({ ...input, ...change }, signal, quotes),
    ).toEqual({ status: "error", reason: "rejected" });
  }
});

it("não permite sair sem aceitar a instalação interna", async () => {
  const { input, signal, quotes } = await consultation("montagem-parcial");
  expect(await checkGuidedDesktop(input, signal, quotes)).toEqual({
    status: "error",
    reason: "rejected",
  });
  expect(
    await checkGuidedDesktop(
      { ...input, acceptedPartialAssembly: true },
      signal,
      quotes,
    ),
  ).toMatchObject({ status: "approved" });
});
it("interrompe por variação de preço sem substituir o conjunto", async () => {
  const { input, signal, quotes } = await consultation();
  const read = async () => guidedDesktopCatalog("comparar-compras");
  expect(await checkGuidedDesktop(input, signal, quotes, read)).toEqual({
    status: "changed",
    reason: "price-decreased",
  });
});

it("suspende o conjunto após troca técnica pelo mesmo preço e invalida a referência antiga", async () => {
  const { input, signal, quotes } = await consultation();
  const changed = await guidedDesktopCatalog();
  const part = changed.desktops[0]?.revision.composition.items.find(
    (item) => item.modelId === "flux-d32",
  );
  if (!part) throw new Error("Memória ausente");
  part.quantity++;
  expect(
    await checkGuidedDesktop(input, signal, quotes, async () => changed),
  ).toEqual({ status: "changed", reason: "variant" });
  expect(await checkGuidedDesktop(input, signal, quotes)).toEqual({
    status: "error",
    reason: "rejected",
  });
});
it("distingue aumento acima do teto de alteração técnica", async () => {
  const { input, signal, quotes } = await consultation();
  const data = await guidedDesktopCatalog();
  const offer = data.offers.find((item) => item.id === input.offerId);
  if (!offer) throw new Error("Oferta ausente");
  offer.pixCents++;
  expect(
    await checkGuidedDesktop(input, signal, quotes, async () => data),
  ).toEqual({ status: "changed", reason: "price-increased" });
});
