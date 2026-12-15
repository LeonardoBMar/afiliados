import { expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "../../mocks/catalog";
import { createRecommendationQuery } from "../recommendations/queries";
import { createGuidedConsultation } from "./consultation";

const submission = {
  attemptId: "62999f18-7f45-4fb3-bd86-ea6bf19fa551",
  request: {
    game: "cs2",
    priority: "fluidez",
    resolution: "1080p",
    budgetCents: 500000,
  },
};

it("compartilha a consulta em andamento e o desfecho da mesma confirmação", async () => {
  const catalog = createCatalog();
  const { promise: read, resolve: release } = Promise.withResolvers<unknown>();
  let reads = 0;
  const consult = createGuidedConsultation(
    createRecommendationQuery(() => {
      reads += 1;
      return read;
    }, catalogClock),
    catalogClock,
  );
  const first = consult(submission);
  const repeated = consult(structuredClone(submission));

  release(catalog);
  const result = await first;
  expect(result).toMatchObject({
    status: "recommended",
    configuration: { id: "torre-b", revision: 1, totalCents: 462000 },
  });
  expect(await repeated).toEqual(result);
  expect(await consult(submission)).toEqual(result);
  expect(reads).toBe(1);
});

it("rejeita uma entrada inválida e não reutiliza a tentativa para outro perfil ou teto", async () => {
  const query = vi.fn(
    createRecommendationQuery(async () => createCatalog(), catalogClock),
  );
  const consult = createGuidedConsultation(query, catalogClock);
  await expect(
    consult({ ...submission, attemptId: "inválido" }),
  ).rejects.toThrow();
  await expect(
    consult({
      ...submission,
      request: { ...submission.request, budgetCents: 500000.5 },
    }),
  ).rejects.toThrow();
  expect(query).not.toHaveBeenCalled();

  await consult(submission);
  for (const change of [
    { game: "valorant" },
    { priority: "qualidade" },
    { budgetCents: 442000 },
  ]) {
    await expect(
      consult({ ...submission, request: { ...submission.request, ...change } }),
    ).rejects.toThrow("outras respostas");
  }
  expect(query).toHaveBeenCalledTimes(1);
  await expect(
    consult({
      ...submission,
      attemptId: "ba698bc3-8e41-4f15-8096-511a55b5c076",
      request: { ...submission.request, game: "valorant", budgetCents: 442000 },
    }),
  ).resolves.toMatchObject({
    status: "recommended",
    configuration: { id: "torre-a", profile: { game: "valorant" } },
  });
});

it("descarta uma resposta incompatível e permite recuperar a tentativa com as mesmas respostas", async () => {
  const query = createRecommendationQuery(
    async () => createCatalog(),
    catalogClock,
  );
  const load = vi
    .fn(query)
    .mockResolvedValueOnce(
      await query({ ...submission.request, game: "valorant" }),
    );
  const consult = createGuidedConsultation(load, catalogClock);

  await expect(consult(submission)).rejects.toThrow("Resultado incompatível");
  await expect(
    consult({
      ...submission,
      request: { ...submission.request, game: "valorant" },
    }),
  ).rejects.toThrow("outras respostas");
  await expect(consult(submission)).resolves.toMatchObject({
    status: "recommended",
    configuration: { profile: { game: "cs2" } },
  });
});

it("compartilha uma leitura ainda pendente e expira o resultado após a retenção local", async () => {
  const catalog = createCatalog();
  const start = catalogClock().getTime();
  let now = start;
  const { promise: read, resolve: release } = Promise.withResolvers<unknown>();
  const load = vi
    .fn<() => Promise<unknown>>(async () => catalog)
    .mockReturnValueOnce(read);
  const consult = createGuidedConsultation(
    createRecommendationQuery(load, catalogClock),
    () => new Date(now),
  );
  const first = consult(submission);
  now = start + 5 * 60 * 1000;
  const duplicate = consult(submission);
  release(catalog);
  await Promise.all([first, duplicate]);
  expect(load).toHaveBeenCalledTimes(1);

  now = start + 24 * 60 * 60 * 1000;
  await consult(submission);
  expect(load).toHaveBeenCalledTimes(2);
});

it.each([
  [442000, 1],
  [500050, 49],
])(
  "rejeita mínimo %i e diferença %i incompatíveis com o teto",
  async (minimumCents, missingCents) => {
    const consult = createGuidedConsultation(
      async () => ({ status: "over-budget", minimumCents, missingCents }),
      catalogClock,
    );
    await expect(consult(submission)).rejects.toThrow("Resultado incompatível");
  },
);

it("admite nova confirmação após 256 consultas concluídas", async () => {
  const consult = createGuidedConsultation(
    async () => ({ status: "unavailable", reason: "no-complete-offers" }),
    catalogClock,
  );
  for (let i = 0; i <= 256; i++)
    await consult({ ...submission, attemptId: crypto.randomUUID() });
});
it("cancela a leitura sem interessados e recupera a mesma tentativa sem reutilizar a resposta tardia", async () => {
  const first = Promise.withResolvers<unknown>();
  const query = vi
    .fn<() => Promise<unknown>>(async () => ({
      status: "unavailable",
      reason: "no-complete-offers",
    }))
    .mockReturnValueOnce(first.promise);
  const consult = createGuidedConsultation(query, catalogClock);
  const controller = new AbortController();
  const request = consult(submission, controller.signal);
  await Promise.resolve();
  controller.abort();
  await expect(request).rejects.toHaveProperty("name", "AbortError");
  await expect(consult(submission)).resolves.toMatchObject({
    reason: "no-complete-offers",
  });
  first.resolve({ status: "unavailable", reason: "empty-catalog" });
  await expect(consult(submission)).resolves.toMatchObject({
    reason: "no-complete-offers",
  });
  expect(query).toHaveBeenCalledTimes(2);
});

it("mantém a identificação da falha recuperável até completar 24 horas desde a confirmação", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const query = vi
    .fn()
    .mockRejectedValueOnce(new Error("Serviço indisponível"))
    .mockResolvedValue({ status: "unavailable", reason: "empty-catalog" });
  const consult = createGuidedConsultation(query, () => new Date(now));

  await expect(consult(submission)).rejects.toThrow("Serviço indisponível");
  now += 24 * 60 * 60 * 1000 - 1;
  const modified = {
    ...submission,
    request: { ...submission.request, budgetCents: 700000 },
  };
  await expect(consult(modified)).rejects.toThrow("outras respostas");
  now += 1;
  await expect(consult(modified)).resolves.toMatchObject({
    reason: "empty-catalog",
  });
});

it("revalida uma tentativa indisponível com a fonte atual e conserva o primeiro resultado", async () => {
  const load = vi
    .fn()
    .mockResolvedValueOnce({
      status: "unavailable",
      reason: "no-complete-offers",
    })
    .mockResolvedValueOnce(
      await createRecommendationQuery(
        async () => createCatalog(),
        catalogClock,
      )(submission.request),
    );
  const consult = createGuidedConsultation(load, catalogClock);
  await expect(consult(submission)).resolves.toMatchObject({
    status: "unavailable",
  });

  const restored = consult(submission, undefined, true);
  const duplicate = consult(submission, undefined, true);
  await expect(restored).resolves.toMatchObject({ status: "recommended" });
  await expect(duplicate).resolves.toEqual(await restored);
  await expect(consult(submission, undefined, true)).resolves.toEqual(
    await restored,
  );
  await expect(consult(submission)).resolves.toMatchObject({
    status: "unavailable",
  });
  expect(load).toHaveBeenCalledTimes(2);
});
