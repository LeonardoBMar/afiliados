import { expect, it, vi } from "vitest";
import { createCatalog, catalogClock } from "../../../mocks/catalog";
import { CatalogReadError } from "../../catalog/read";
import { createRecommendationQuery } from "../../recommendations/queries";
import {
  createGuidedConsultation,
  GuidedReadError,
  guidedReadFailureReason,
} from "./consultation";

const oneDayMs = 24 * 60 * 60 * 1000;
const attemptIdFor = (index: number) =>
  `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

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

it("preserva 32 leituras pendentes e admite outra após liberar uma vaga", async () => {
  const first = Promise.withResolvers<unknown>();
  const others = Promise.withResolvers<unknown>();
  const result = { status: "unavailable", reason: "empty-catalog" } as const;
  const next = { ...submission, attemptId: attemptIdFor(100) };
  const query = vi.fn((_request, { attemptId }) => {
    if (attemptId === submission.attemptId) return first.promise;
    if (attemptId === next.attemptId) return Promise.resolve(result);
    return others.promise;
  });
  const consult = createGuidedConsultation(query, catalogClock);
  const initial = consult(submission);
  const pending = Array.from({ length: 31 }, (_, index) =>
    consult({ ...submission, attemptId: attemptIdFor(index + 1) }),
  );
  await expect(consult(next)).rejects.toMatchObject({
    reason: "service-unavailable",
  });
  expect(query).toHaveBeenCalledTimes(32);
  first.resolve(result);
  await expect(initial).resolves.toEqual(result);
  const admitted = consult(next);
  others.resolve(result);
  await expect(Promise.all([...pending, admitted])).resolves.toEqual(
    Array(32).fill(result),
  );
  expect(query).toHaveBeenCalledTimes(33);
});

it("cancelar um interessado mantém a leitura compartilhada para o outro", async () => {
  const read = Promise.withResolvers<unknown>();
  const query = vi.fn(() => read.promise);
  const consult = createGuidedConsultation(query, catalogClock);
  const controller = new AbortController();
  const first = consult(submission, controller.signal);
  const second = consult(structuredClone(submission));
  await Promise.resolve();
  controller.abort();
  await expect(first).rejects.toMatchObject({ name: "AbortError" });
  const result = { status: "unavailable", reason: "empty-catalog" };
  read.resolve(result);
  await expect(second).resolves.toEqual(result);
  await expect(consult(submission)).resolves.toEqual(result);
  expect(query).toHaveBeenCalledTimes(1);
});

it("rejeita restauração de tentativa inexistente ou expirada no limite exato e preserva o prazo original na recuperação", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const contexts: Array<{ readNumber: number; expiresAt: number }> = [];
  const query = vi.fn(async (_request, context) => {
    contexts.push({
      readNumber: context.readNumber,
      expiresAt: context.expiresAt,
    });
    if (context.readNumber === 1)
      return {
        status: "over-budget",
        minimumCents: 520000,
        missingCents: 20000,
      };
    return createRecommendationQuery(
      async () => createCatalog(),
      catalogClock,
    )(submission.request);
  });
  const consult = createGuidedConsultation(query, () => new Date(now));

  await expect(consult(submission, undefined, true)).rejects.toMatchObject({
    reason: "rejected",
  });
  expect(query).not.toHaveBeenCalled();

  await expect(consult(submission)).resolves.toMatchObject({
    status: "over-budget",
    minimumCents: 520000,
    missingCents: 20000,
  });

  now = start + oneDayMs - 1;
  await expect(consult(submission, undefined, true)).resolves.toMatchObject({
    status: "recommended",
    configuration: { id: "torre-b" },
  });
  // O primeiro resultado da confirmação permanece preservado após a recuperação.
  await expect(consult(submission)).resolves.toMatchObject({
    status: "over-budget",
    minimumCents: 520000,
  });
  expect(contexts).toEqual([
    { readNumber: 1, expiresAt: start + oneDayMs },
    { readNumber: 2, expiresAt: start + oneDayMs },
  ]);

  now = start + oneDayMs;
  await expect(consult(submission, undefined, true)).rejects.toMatchObject({
    reason: "rejected",
  });
  expect(query).toHaveBeenCalledTimes(2);
});

it("rejeita recomendação acima do teto, preserva revisionToken no parse customizado e classifica falhas", async () => {
  const catalogQuery = createRecommendationQuery(
    async () => createCatalog(),
    catalogClock,
  );
  const expensive = await catalogQuery(submission.request);
  const cheapRequest = {
    ...submission,
    request: { ...submission.request, budgetCents: 442000 },
  };
  const consultExpensive = createGuidedConsultation(
    async () => expensive,
    catalogClock,
  );
  await expect(consultExpensive(cheapRequest)).rejects.toThrow(
    "Resultado incompatível",
  );

  const consultInvalid = createGuidedConsultation(
    async () => ({ status: "desconhecido" }),
    catalogClock,
  );
  await expect(consultInvalid(submission)).rejects.toThrow();

  const token = "11111111-1111-4111-8111-111111111111";
  const consultWithToken = createGuidedConsultation(
    async () => ({ ...expensive, revisionToken: token }),
    catalogClock,
    (output) => output as typeof expensive & { revisionToken: string },
  );
  await expect(consultWithToken(submission)).resolves.toMatchObject({
    status: "recommended",
    revisionToken: token,
  });

  expect(
    guidedReadFailureReason(new GuidedReadError("rejected", "inválida")),
  ).toBe("rejected");
  expect(
    guidedReadFailureReason(
      new GuidedReadError("service-unavailable", "lotado"),
    ),
  ).toBe("service-unavailable");
  expect(guidedReadFailureReason(new CatalogReadError("falha de rede"))).toBe(
    "service-unavailable",
  );
  expect(guidedReadFailureReason(new Error("erro inesperado"))).toBe(
    "invalid-response",
  );
});

it("rejeita sinal previamente cancelado, compartilha falha e protege a leitura atual contra finalização tardia da anterior", async () => {
  const firstRead = Promise.withResolvers<unknown>();
  const secondRead = Promise.withResolvers<unknown>();
  const thirdRead = Promise.withResolvers<unknown>();
  let calls = 0;
  const query = vi.fn(() => {
    calls += 1;
    if (calls === 1) return firstRead.promise;
    if (calls === 2) return secondRead.promise;
    return thirdRead.promise;
  });
  const consult = createGuidedConsultation(query, catalogClock);

  const preAborted = new AbortController();
  preAborted.abort(new DOMException("Cancelada", "AbortError"));
  await expect(consult(submission, preAborted.signal)).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(query).not.toHaveBeenCalled();

  // Inicia leitura 1 e cancela o único interessado sem resolver a Promise ainda.
  const firstController = new AbortController();
  const abandoned = consult(submission, firstController.signal);
  await Promise.resolve();
  firstController.abort();
  await expect(abandoned).rejects.toMatchObject({ name: "AbortError" });

  // Inicia leitura 2 enquanto a leitura 1 ainda não finalizou.
  const currentA = consult(submission);
  await Promise.resolve();
  firstRead.reject(new Error("Falha tardia da leitura cancelada"));
  for (let tick = 0; tick < 4; tick++) await Promise.resolve();

  // Uma nova consulta deve compartilhar a leitura 2 (não disparar leitura 3).
  const currentB = consult(structuredClone(submission));
  await Promise.resolve();
  expect(query).toHaveBeenCalledTimes(2);

  // Falha compartilhada entre múltiplos interessados da leitura 2.
  secondRead.reject(new CatalogReadError("Falha temporária"));
  await expect(currentA).rejects.toThrow("Falha temporária");
  await expect(currentB).rejects.toThrow("Falha temporária");

  // Após falha, a tentativa pode iniciar nova leitura (leitura 3).
  const recovered = consult(submission);
  const ok = { status: "unavailable", reason: "empty-catalog" };
  thirdRead.resolve(ok);
  await expect(recovered).resolves.toEqual(ok);
  expect(query).toHaveBeenCalledTimes(3);
});

it("remove a primeira tentativa elegível na ordem de inserção e preserva pendentes e expiradas em andamento", async () => {
  const start = catalogClock().getTime();
  let now = start;
  const firstPending = Promise.withResolvers<unknown>();
  const othersPending = Promise.withResolvers<unknown>();
  const doneResult = { status: "unavailable", reason: "empty-catalog" };
  const firstId = attemptIdFor(201);
  const idleFirstId = attemptIdFor(202);
  const idleSecondId = attemptIdFor(203);
  const extraId = attemptIdFor(240);
  let firstPendingIssued = false;
  const query = vi.fn(async (_request, { attemptId }) => {
    if (attemptId === firstId && !firstPendingIssued) {
      firstPendingIssued = true;
      return firstPending.promise;
    }
    if (
      attemptId === firstId ||
      attemptId === idleFirstId ||
      attemptId === idleSecondId
    )
      return doneResult;
    return othersPending.promise;
  });
  const consult = createGuidedConsultation(query, () => new Date(now));

  // Posição 1 (mais antiga): pendente. Posições 2 e 3: ociosas elegíveis. Posições 4..32: pendentes.
  const p1 = consult({ ...submission, attemptId: firstId });
  await expect(
    consult({ ...submission, attemptId: idleFirstId }),
  ).resolves.toEqual(doneResult);
  await expect(
    consult({ ...submission, attemptId: idleSecondId }),
  ).resolves.toEqual(doneResult);
  const rest = Array.from({ length: 29 }, (_, index) =>
    consult({ ...submission, attemptId: attemptIdFor(204 + index) }),
  );

  // A 33ª tentativa remove somente a primeira elegível (posição 2), preservando p1 e a segunda elegível (posição 3).
  const pExtra = consult({ ...submission, attemptId: extraId });
  await expect(
    consult({
      attemptId: firstId,
      request: { ...submission.request, budgetCents: 600000 },
    }),
  ).rejects.toThrow("outras respostas");
  await expect(
    consult({ ...submission, attemptId: idleFirstId }, undefined, true),
  ).rejects.toMatchObject({ reason: "rejected" });
  await expect(
    consult({
      attemptId: idleSecondId,
      request: { ...submission.request, budgetCents: 600000 },
    }),
  ).rejects.toThrow("outras respostas");

  // Mesmo após atingir 24h enquanto p1 está pendente, a limpeza preserva p1 e sua identidade.
  now = start + oneDayMs;
  await expect(
    consult({ ...submission, attemptId: idleFirstId }, undefined, true),
  ).rejects.toMatchObject({ reason: "rejected" });
  await expect(
    consult({
      attemptId: firstId,
      request: { ...submission.request, budgetCents: 600000 },
    }),
  ).rejects.toThrow("outras respostas");

  // p1 ainda estava ativa no Map quando o resultado chegou.
  firstPending.resolve(doneResult);
  await expect(p1).resolves.toEqual(doneResult);

  // Após concluir expirada, a próxima limpeza remove p1.
  await expect(
    consult({ ...submission, attemptId: firstId }, undefined, true),
  ).rejects.toMatchObject({ reason: "rejected" });

  othersPending.resolve(doneResult);
  await expect(Promise.all([...rest, pExtra])).resolves.toEqual(
    Array(30).fill(doneResult),
  );
});

it("não reutiliza resposta da fonte resolvida no mesmo turno do cancelamento do único interessado", async () => {
  const firstRead = Promise.withResolvers<unknown>();
  const freshResult = {
    status: "unavailable",
    reason: "no-complete-offers",
  } as const;
  const query = vi
    .fn<() => Promise<unknown>>(async () => freshResult)
    .mockReturnValueOnce(firstRead.promise);
  const consult = createGuidedConsultation(query, catalogClock);
  const controller = new AbortController();

  const canceled = consult(submission, controller.signal);
  await Promise.resolve();
  controller.abort();
  firstRead.resolve({ status: "unavailable", reason: "empty-catalog" });

  await expect(canceled).rejects.toMatchObject({ name: "AbortError" });
  await expect(consult(submission)).resolves.toEqual(freshResult);
  expect(query).toHaveBeenCalledTimes(2);
});
