// @vitest-environment node
import { expect, it, vi } from "vitest";
import { POST as consult } from "@/app/(dev)/api/modo-guiado/consulta/route.dev";
import { POST as reconfirm } from "@/app/(dev)/api/modo-guiado/reconferencia/route.dev";
import {
  guidedConsultationResultSchema,
  type GuidedDemoRead,
  type GuidedDemoScenario,
} from "../schemas";
import { guidedReconfirmationResultSchema } from "./reconfirmation-schemas";
import { checkedResponse, recheckOutcome } from "../offers/offer-recheck";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

function post(body: unknown) {
  return new Request("http://localhost/", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

async function prepare(scenario: GuidedDemoScenario, targetPartId = "storage") {
  const initial: GuidedDemoRead = {
    scope: crypto.randomUUID(),
    scenario,
    submission: {
      attemptId: crypto.randomUUID(),
      request: {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450000,
      },
    },
  };
  const quote = guidedConsultationResultSchema.parse(
    await (await consult(post(initial))).json(),
  );
  if (quote.status !== "recommended")
    throw new Error("A torre inicial deve ser elegível.");
  const { revisionToken, items, totalCents } = quote.configuration;
  return {
    ...initial,
    targetPartId,
    revisionToken,
    confirmedTotalCents: totalCents,
    choices: items.map((part) => ({
      partId: part.id,
      offerId: part.offers[0].id,
    })),
  };
}

it("bloqueia a saída após alteração no destino da memória e reconfere a seleção revisada", async () => {
  const input = await prepare("destination-changes-on-exit");
  const response = await reconfirm(post(input));
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const body: unknown = await response.json();
  expect(JSON.stringify(body)).not.toContain("https://");
  const blocked = guidedReconfirmationResultSchema.parse(body);
  expect(blocked).toMatchObject({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: "memory", reason: "destination" }],
  });
  if (blocked.status !== "blocked" || blocked.reason !== "conditions-changed")
    throw new Error("A alteração deve ser revisada.");
  const rejected = await reconfirm(
    post({ ...input, scope: crypto.randomUUID() }),
  );
  expect(rejected.status).toBe(400);

  const retry = await reconfirm(
    post({
      ...input,
      revisionToken: blocked.result.configuration.revisionToken,
    }),
  );
  expect(
    guidedReconfirmationResultSchema.parse(await retry.json()),
  ).toMatchObject({
    status: "approved",
    destination: "/modo-guiado/saida",
    affiliate: false,
  });
});

it.each([
  ["price-increases-on-exit", "price", 443000],
  ["price-decreases-on-exit", "price", 441000],
  ["same-price-new-store", "store", 442000],
  ["affiliate-status-changes", "affiliate", 442000],
] as const)(
  "revisa a oferta selecionada em %s mesmo ao acionar o SSD",
  async (scenario, reason, totalCents) => {
    const input = await prepare(scenario);
    const response = await reconfirm(post(input));
    expect(
      guidedReconfirmationResultSchema.parse(await response.json()),
    ).toMatchObject({
      status: "blocked",
      reason: "conditions-changed",
      changes: [{ partId: "memory", reason }],
      result: {
        status: "recommended",
        configuration: { id: "torre-a", revision: 1, totalCents },
      },
    });
  },
);

it.each([
  ["offer-renewed-on-exit", 442000],
  ["cheaper-unselected-offer", 440000],
  ["offer-before-expiry-on-exit", 442000],
] as const)("preserva a seleção válida em %s", async (scenario, totalCents) => {
  const input = await prepare(scenario);
  const response = await reconfirm(post(input));
  expect(
    guidedReconfirmationResultSchema.parse(await response.json()),
  ).toMatchObject({
    status: "approved",
    destination: "/modo-guiado/saida",
    result: { status: "recommended", configuration: { totalCents } },
  });
});

it("bloqueia no limite de 24 horas e informa os R$ 30 que faltam para o menor total completo", async () => {
  const input = await prepare("offer-expires-on-exit");
  const response = await reconfirm(post(input));
  const result = checkedResponse(await response.json(), input.submission);
  expect(recheckOutcome(result)).toEqual({
    status: "blocked",
    reasons: ["over-budget", "expired"],
  });
  expect(result).toEqual({
    status: "blocked",
    reason: "over-budget",
    changes: [{ partId: "cpu", reason: "expired" }],
    result: {
      status: "over-budget",
      minimumCents: 453000,
      missingCents: 3000,
    },
  });
});

it("propõe uma torre completa quando a versão original é retirada", async () => {
  const input = await prepare("configuration-withdrawn");
  const response = await reconfirm(post(input));
  const replacement = guidedReconfirmationResultSchema.parse(
    await response.json(),
  );
  expect(replacement).toMatchObject({
    status: "blocked",
    reason: "tower-replaced",
    result: {
      status: "recommended",
      configuration: { name: "Torre B (simulação)", totalCents: 449000 },
    },
  });
  if (
    replacement.status !== "blocked" ||
    replacement.reason !== "tower-replaced"
  )
    throw new Error("Substituição esperada.");
  const { items, revisionToken, totalCents } = replacement.result.configuration;
  const reconfirmed = await reconfirm(
    post({
      ...input,
      revisionToken,
      confirmedTotalCents: totalCents,
      choices: items.map((part) => ({
        partId: part.id,
        offerId: part.offers[0].id,
      })),
    }),
  );
  expect(
    guidedReconfirmationResultSchema.parse(await reconfirmed.json()),
  ).toMatchObject({
    status: "approved",
    destination: "/modo-guiado/saida",
  });
});

it("interrompe no fim da promoção e exige escolher a próxima oferta antes da saída", async () => {
  const input = await prepare("promotion-ends-on-exit");
  const response = await reconfirm(post(input));
  const blocked = guidedReconfirmationResultSchema.parse(await response.json());
  expect(blocked).toMatchObject({
    status: "blocked",
    reason: "conditions-changed",
    changes: [{ partId: "memory", reason: "expired" }],
    result: { status: "recommended", configuration: { totalCents: 443000 } },
  });
  if (blocked.status !== "blocked" || blocked.reason !== "conditions-changed")
    throw new Error("A oferta vencida deve ser revisada.");

  const { revisionToken } = blocked.result.configuration;
  const stale = await reconfirm(post({ ...input, revisionToken }));
  expect(stale.status).toBe(400);

  const reviewed = await reconfirm(
    post({
      ...input,
      revisionToken,
      confirmedTotalCents: 443000,
      choices: input.choices.map((choice) =>
        choice.partId === "memory"
          ? { ...choice, offerId: "memoria-sem-promocao" }
          : choice,
      ),
    }),
  );
  expect(
    guidedReconfirmationResultSchema.parse(await reviewed.json()),
  ).toMatchObject({
    status: "approved",
    destination: "/modo-guiado/saida",
  });
});

it("bloqueia a saída sem preço parcial quando não resta nenhuma versão", async () => {
  const input = await prepare("all-configurations-withdrawn");
  const response = await reconfirm(post(input));
  const result = checkedResponse(await response.json(), input.submission);
  expect(recheckOutcome(result)).toEqual({
    status: "blocked",
    reasons: ["unavailable", "tower-replaced"],
  });
  expect(result).toEqual({
    status: "blocked",
    reason: "unavailable",
    changes: [{ reason: "tower-replaced" }],
    result: { status: "unavailable", reason: "no-profile-evidence" },
  });
});

it("bloqueia a saída em caso de falha técnica", async () => {
  const input = await prepare("reconfirmation-failure");
  const response = await reconfirm(post(input));
  expect(response.status).toBe(503);
  expect(guidedReconfirmationResultSchema.parse(await response.json())).toEqual(
    {
      status: "error",
      reason: "service-unavailable",
    },
  );
});

it("aprova a oferta afiliada escolhida voluntariamente acima do teto", async () => {
  const input = await prepare("cheaper-unselected-offer", "cpu");
  const response = await reconfirm(
    post({
      ...input,
      confirmedTotalCents: 453000,
      choices: input.choices.map((choice) =>
        choice.partId === "cpu"
          ? { ...choice, offerId: "alternativa" }
          : choice,
      ),
    }),
  );
  expect(
    guidedReconfirmationResultSchema.parse(await response.json()),
  ).toMatchObject({
    status: "approved",
    destination: "/modo-guiado/saida",
    affiliate: true,
    result: { status: "recommended", configuration: { totalCents: 440000 } },
  });
});

it("rejeita escolhas incompletas, total forjado e oferta de outra peça", async () => {
  const input = await prepare("available");
  for (const selection of [
    { choices: input.choices.slice(1) },
    { confirmedTotalCents: 442001 },
    { targetPartId: "outra-peça" },
    {
      choices: [
        ...input.choices.slice(1),
        { partId: "cpu", offerId: "oferta-memory" },
      ],
    },
  ]) {
    const response = await reconfirm(post({ ...input, ...selection }));
    expect(response.status).toBe(400);
    expect(
      guidedReconfirmationResultSchema.parse(await response.json()),
    ).toEqual({
      status: "error",
      reason: "rejected",
    });
  }
});
