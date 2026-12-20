import { afterEach, describe, expect, it, vi } from "vitest";
import { z, ZodError } from "zod";
import {
  SUGGESTION_DEBOUNCE_MS,
  SUGGESTION_MAX_ITEMS,
  SUGGESTION_MIN_QUERY_LENGTH,
  createSuggestionScheduler,
  suggestionOptionSchema,
  type SuggestionQuery,
} from "./suggestion-scheduler";

afterEach(() => {
  vi.useRealTimers();
});

describe("agendador de sugestões de busca — entrada e limite mínimo", () => {
  it("inicia em estado idle com constantes padrão do contrato", () => {
    const query = vi.fn(async () => []);
    const scheduler = createSuggestionScheduler({ query });

    expect(SUGGESTION_MIN_QUERY_LENGTH).toBe(2);
    expect(SUGGESTION_DEBOUNCE_MS).toBe(250);
    expect(SUGGESTION_MAX_ITEMS).toBe(8);
    expect(scheduler.getState()).toEqual({
      status: "idle",
      rawQuery: "",
      query: "",
      items: [],
    });
    expect(scheduler.isDisposed()).toBe(false);
    expect(query).not.toHaveBeenCalled();
  });

  it("valida configuração e entrada textual com Zod sem corromper o estado", () => {
    const query = vi.fn(async () => []);

    expect(() => createSuggestionScheduler({ query, debounceMs: -1 })).toThrow(
      ZodError,
    );
    expect(() =>
      createSuggestionScheduler({ query, minQueryLength: 0 }),
    ).toThrow(ZodError);
    expect(() =>
      createSuggestionScheduler({ query, minQueryLength: 1 }),
    ).toThrow(ZodError);
    expect(() =>
      createSuggestionScheduler({ query, maxSuggestions: 0 }),
    ).toThrow(ZodError);
    expect(() =>
      createSuggestionScheduler({ query, maxSuggestions: 9 }),
    ).toThrow(ZodError);

    const scheduler = createSuggestionScheduler({ query });

    expect(() => scheduler.update(null)).toThrow(ZodError);
    expect(() => scheduler.update(123)).toThrow(ZodError);
    expect(scheduler.getState()).toEqual({
      status: "idle",
      rawQuery: "",
      query: "",
      items: [],
    });
  });

  it("consulta ao completar dois grafemas e mantém a grafia da entrada", () => {
    vi.useFakeTimers();
    const query = vi.fn<SuggestionQuery>(async () => []);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("  a\u0301s  ");
    vi.advanceTimersByTime(250);

    expect(scheduler.getState().rawQuery).toBe("  a\u0301s  ");
    expect(query.mock.calls[0]?.[0]).toBe("a\u0301s");
  });

  it.each([
    "",
    "   ",
    "r",
    " r ",
    "🎮",
    "á",
    "a\u0301",
    "\u200B\u200C",
    "x\u200B",
    "👩‍💻",
  ])(
    "limpa sem consultar quando a entrada %j tem menos de dois caracteres visíveis",
    (rawInput) => {
      vi.useFakeTimers();
      const query = vi.fn(async () => []);
      const scheduler = createSuggestionScheduler({ query });

      const state = scheduler.update(rawInput);
      vi.advanceTimersByTime(500);

      expect(state).toEqual({
        status: "idle",
        rawQuery: rawInput,
        query: rawInput.trim(),
        items: [],
      });
      expect(query).not.toHaveBeenCalled();
    },
  );
});

describe("agendador de sugestões de busca — espera de 250 ms e digitação rápida", () => {
  it("aguarda 249 ms sem consultar e dispara exatamente em 250 ms com AbortSignal", async () => {
    vi.useFakeTimers();
    const deferred = Promise.withResolvers<unknown>();
    const query = vi.fn<SuggestionQuery>(() => deferred.promise);
    const scheduler = createSuggestionScheduler({ query });

    const debouncingState = scheduler.update("  RTX 4060  ");
    expect(debouncingState).toEqual({
      status: "debouncing",
      rawQuery: "  RTX 4060  ",
      query: "RTX 4060",
      items: [],
    });

    vi.advanceTimersByTime(249);
    expect(query).not.toHaveBeenCalled();
    expect(scheduler.getState().status).toBe("debouncing");

    vi.advanceTimersByTime(1);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[0]).toBe("RTX 4060");
    expect(query.mock.calls[0]?.[1]).toBeInstanceOf(AbortSignal);
    expect(query.mock.calls[0]?.[1].aborted).toBe(false);
    expect(scheduler.getState()).toEqual({
      status: "loading",
      rawQuery: "  RTX 4060  ",
      query: "RTX 4060",
      items: [],
    });

    deferred.resolve([
      { id: "gpu-rtx-4060", group: "Produtos", label: "GeForce RTX 4060" },
    ]);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "  RTX 4060  ",
      query: "RTX 4060",
      items: [
        { id: "gpu-rtx-4060", group: "Produtos", label: "GeForce RTX 4060" },
      ],
    });
  });

  it("reinicia o prazo de 250 ms em digitação rápida e invalida imediatamente a resposta anterior", async () => {
    vi.useFakeTimers();
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    const query = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rt");
    vi.advanceTimersByTime(120);
    scheduler.update("rtx");
    vi.advanceTimersByTime(249);
    expect(query).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[0]).toBe("rtx");

    first.resolve([{ id: "gpu-4060", group: "Produtos", label: "RTX 4060" }]);
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().status).toBe("ready");

    const afterEdit = scheduler.update("rtx 4060 ti");
    expect(afterEdit).toEqual({
      status: "debouncing",
      rawQuery: "rtx 4060 ti",
      query: "rtx 4060 ti",
      items: [],
    });
    expect(scheduler.getState().items).toEqual([]);

    vi.advanceTimersByTime(250);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1]?.[0]).toBe("rtx 4060 ti");
  });

  it("permite injetar um relógio controlável próprio sem depender do relógio global", async () => {
    const scheduled: Array<{
      delayMs: number;
      run: () => void;
      cancelled: boolean;
    }> = [];
    const clock = {
      schedule(callback: () => void, delayMs: number) {
        const entry = { delayMs, run: callback, cancelled: false };
        scheduled.push(entry);
        return () => {
          entry.cancelled = true;
        };
      },
    };
    const query = vi.fn<SuggestionQuery>(async () => [
      { id: "game-cs2", group: "Jogos", label: "CS2" },
    ]);
    const scheduler = createSuggestionScheduler({ query, clock });

    scheduler.update("co");
    scheduler.update("cs");

    expect(scheduled).toHaveLength(2);
    expect(scheduled[0]?.delayMs).toBe(250);
    expect(scheduled[0]?.cancelled).toBe(true);
    expect(scheduled[1]?.delayMs).toBe(250);
    expect(scheduled[1]?.cancelled).toBe(false);
    expect(query).not.toHaveBeenCalled();

    // Mesmo se o relógio disparar um callback cancelado, o timer atual é liberado.
    scheduled[0]?.run();
    scheduler.update("cs2");
    expect(scheduled[1]?.cancelled).toBe(true);
    scheduled[2]?.run();
    await Promise.resolve();
    await Promise.resolve();

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[0]).toBe("cs2");
    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "cs2",
      query: "cs2",
      items: [{ id: "game-cs2", group: "Jogos", label: "CS2" }],
    });
  });
});

describe("agendador de sugestões de busca — deduplicação, limite, vazio e erro", () => {
  it("preserva tipos distintos com o mesmo id e mantém só a primeira ocorrência de cada opção", async () => {
    vi.useFakeTimers();
    const game = { kind: "game", id: "cs2", group: "Jogos", label: "CS2" };
    const build = {
      kind: "configuration",
      id: "cs2",
      group: "Configurações",
      label: "PC para CS2",
    };
    const scheduler = createSuggestionScheduler({
      query: async () => [game, { ...game, group: "Destaques" }, build],
    });

    scheduler.update("cs");
    await vi.advanceTimersByTimeAsync(250);

    expect(scheduler.getState().items).toEqual([game, build]);
  });

  it("entrega até oito opções únicas por id preservando ordem e grupo da fonte sem mutar a entrada", async () => {
    vi.useFakeTimers();
    const sourceItems = [
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060" },
      { id: "cat-gpu", group: "Categorias", label: "Placas de vídeo" },
      { id: "gpu-4060", group: "Destaques", label: "RTX 4060 duplicada" },
      { id: "gpu-4060-ti", group: "Produtos", label: "RTX 4060 Ti" },
      { id: "brand-nvidia", group: "Marcas", label: "NVIDIA" },
      { id: "cat-gpu", group: "Outro", label: "Duplicata de categoria" },
      { id: "build-cs2", group: "Configurações", label: "PC CS2 1080p" },
      { id: "gpu-4070", group: "Produtos", label: "RTX 4070" },
      { id: "game-cs2", group: "Jogos", label: "CS2" },
      { id: "gpu-4070-super", group: "Produtos", label: "RTX 4070 Super" },
      { id: "gpu-4080", group: "Produtos", label: "RTX 4080" },
    ];
    const snapshotBefore = structuredClone(sourceItems);
    const query = vi.fn(async () => sourceItems);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();

    const state = scheduler.getState();
    expect(state.status).toBe("ready");
    expect(state.items).toEqual([
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060" },
      { id: "cat-gpu", group: "Categorias", label: "Placas de vídeo" },
      { id: "gpu-4060-ti", group: "Produtos", label: "RTX 4060 Ti" },
      { id: "brand-nvidia", group: "Marcas", label: "NVIDIA" },
      { id: "build-cs2", group: "Configurações", label: "PC CS2 1080p" },
      { id: "gpu-4070", group: "Produtos", label: "RTX 4070" },
      { id: "game-cs2", group: "Jogos", label: "CS2" },
      { id: "gpu-4070-super", group: "Produtos", label: "RTX 4070 Super" },
    ]);
    expect(state.items).toHaveLength(8);
    expect(sourceItems).toEqual(snapshotBefore);

    sourceItems.push({ id: "extra", group: "Produtos", label: "Mutação" });
    expect(scheduler.getState().items).toHaveLength(8);
  });

  it("diferencia resultado vazio de estado inicial e de erro atual", async () => {
    vi.useFakeTimers();
    const query = vi.fn(async () => []);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("modelo inexistente");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "empty",
      rawQuery: "modelo inexistente",
      query: "modelo inexistente",
      items: [],
    });
  });

  it("registra erro atual quando a consulta rejeita ou lança exceção síncrona", async () => {
    vi.useFakeTimers();
    const asyncFailure = new Error("falha temporária");
    const syncFailure = new Error("falha síncrona");
    const query = vi
      .fn()
      .mockRejectedValueOnce(asyncFailure)
      .mockImplementationOnce(() => {
        throw syncFailure;
      });
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx 4060");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "error",
      rawQuery: "rtx 4060",
      query: "rtx 4060",
      items: [],
      reason: "query-failed",
      error: asyncFailure,
    });

    scheduler.update("ryzen 5600");
    expect(scheduler.getState().status).toBe("debouncing");
    vi.advanceTimersByTime(250);

    expect(scheduler.getState()).toEqual({
      status: "error",
      rawQuery: "ryzen 5600",
      query: "ryzen 5600",
      items: [],
      reason: "query-failed",
      error: syncFailure,
    });
  });

  it.for([
    null,
    "inválido",
    [{ id: "cs2", kind: " ", group: "Jogos", label: "CS2" }],
    [{ id: " ", group: "Produtos", label: "Sem id" }],
    [{ id: "gpu-1", group: "", label: "Sem grupo" }],
    [{ id: "gpu-1", group: "Produtos", label: "   " }],
    [{ id: "gpu-1", group: "Produtos", label: "RTX", extra: true }],
  ])(
    "classifica resposta fora do contrato Zod %j como erro invalid-response",
    async (payload) => {
      vi.useFakeTimers();
      const query = vi.fn(async () => payload);
      const scheduler = createSuggestionScheduler({ query });

      scheduler.update("rtx");
      vi.advanceTimersByTime(250);
      await Promise.resolve();
      await Promise.resolve();

      const state = scheduler.getState();
      expect(state.status).toBe("error");
      if (state.status !== "error") throw new Error("Esperava estado de erro");
      expect(state.reason).toBe("invalid-response");
      expect(state.error).toBeInstanceOf(ZodError);
      expect(state.items).toEqual([]);
    },
  );

  it("aceita schema customizado de sugestão mantendo contrato mínimo e deduplicação", async () => {
    vi.useFakeTimers();
    const enrichedSchema = suggestionOptionSchema.extend({
      href: z.string().min(1),
    });
    const query = vi.fn(async () => [
      {
        id: "gpu-4060",
        group: "Produtos",
        label: "RTX 4060",
        href: "/produto/rtx-4060",
      },
      {
        id: "gpu-4060",
        group: "Produtos",
        label: "RTX 4060 repetida",
        href: "/produto/rtx-4060-dup",
      },
    ]);
    const scheduler = createSuggestionScheduler({
      query,
      itemSchema: enrichedSchema,
    });

    scheduler.update("rtx");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "rtx",
      query: "rtx",
      items: [
        {
          id: "gpu-4060",
          group: "Produtos",
          label: "RTX 4060",
          href: "/produto/rtx-4060",
        },
      ],
    });
  });
});

describe("agendador de sugestões de busca — limpeza e respostas invertidas", () => {
  it("preserva a última edição mesmo quando ela ocorre durante o cancelamento", async () => {
    vi.useFakeTimers();
    const query = vi.fn<SuggestionQuery>(async () => []);
    const scheduler = createSuggestionScheduler({ query });
    scheduler.update("ssd");
    vi.advanceTimersByTime(250);
    query.mock.calls[0]?.[1].addEventListener("abort", () => {
      scheduler.update("rtx 4060");
    });

    scheduler.update("rtx");
    await vi.advanceTimersByTimeAsync(250);

    expect(query.mock.calls.map(([term]) => term)).toEqual(["ssd", "rtx 4060"]);
    expect(scheduler.getState().query).toBe("rtx 4060");
  });

  it("cancela timer e consulta em voo ao limpar ou reduzir para menos de dois caracteres", async () => {
    vi.useFakeTimers();
    const inFlight = Promise.withResolvers<unknown>();
    const query = vi.fn<SuggestionQuery>(() => inFlight.promise);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx");
    vi.advanceTimersByTime(100);
    scheduler.update(" r ");
    vi.advanceTimersByTime(500);
    expect(query).not.toHaveBeenCalled();
    expect(scheduler.getState()).toEqual({
      status: "idle",
      rawQuery: " r ",
      query: "r",
      items: [],
    });

    scheduler.update("rtx 4060");
    vi.advanceTimersByTime(250);
    expect(query).toHaveBeenCalledTimes(1);
    const firstSignal = query.mock.calls[0]?.[1];
    expect(firstSignal?.aborted).toBe(false);

    const cleared = scheduler.clear();
    expect(firstSignal?.aborted).toBe(true);
    expect(cleared).toEqual({
      status: "idle",
      rawQuery: "",
      query: "",
      items: [],
    });

    inFlight.resolve([
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060" },
    ]);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual(cleared);
  });

  it("descarta resposta antiga que resolve após a atual mesmo ignorando AbortSignal", async () => {
    vi.useFakeTimers();
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    const query = vi
      .fn<SuggestionQuery>(() => first.promise)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const listener = vi.fn();
    const scheduler = createSuggestionScheduler({ query });
    scheduler.subscribe(listener);

    scheduler.update("rtx");
    vi.advanceTimersByTime(250);
    const firstSignal = query.mock.calls[0]?.[1];

    scheduler.update("ryzen");
    expect(firstSignal?.aborted).toBe(true);
    expect(scheduler.getState().status).toBe("debouncing");

    vi.advanceTimersByTime(250);
    const secondSignal = query.mock.calls[1]?.[1];
    expect(secondSignal?.aborted).toBe(false);

    second.resolve([
      { id: "cpu-5600", group: "Produtos", label: "Ryzen 5 5600" },
    ]);
    await Promise.resolve();
    await Promise.resolve();

    const currentSnapshot = scheduler.getState();
    expect(currentSnapshot).toEqual({
      status: "ready",
      rawQuery: "ryzen",
      query: "ryzen",
      items: [{ id: "cpu-5600", group: "Produtos", label: "Ryzen 5 5600" }],
    });

    const notificationsBeforeLate = listener.mock.calls.length;
    first.resolve([{ id: "gpu-4060", group: "Produtos", label: "RTX 4060" }]);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual(currentSnapshot);
    expect(listener).toHaveBeenCalledTimes(notificationsBeforeLate);
  });

  it("descarta erro tardio de consulta antiga mesmo sobre resultado atual ou durante espera", async () => {
    vi.useFakeTimers();
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    const third = Promise.withResolvers<unknown>();
    const query = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
      .mockReturnValueOnce(third.promise);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx");
    vi.advanceTimersByTime(250);

    scheduler.update("ryzen");
    first.reject(new Error("erro antigo durante debounce"));
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState()).toEqual({
      status: "debouncing",
      rawQuery: "ryzen",
      query: "ryzen",
      items: [],
    });

    vi.advanceTimersByTime(250);
    scheduler.update("ssd");
    vi.advanceTimersByTime(250);

    third.resolve([]);
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().status).toBe("empty");

    second.reject(new Error("erro antigo sobre resultado vazio"));
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState()).toEqual({
      status: "empty",
      rawQuery: "ssd",
      query: "ssd",
      items: [],
    });
  });
});

describe("agendador de sugestões de busca — tentar de novo, repetição e descarte", () => {
  it("permite tentar de novo imediatamente após erro e ignora retry fora do estado de erro", async () => {
    vi.useFakeTimers();
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    const query = vi
      .fn<SuggestionQuery>(() => first.promise)
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const scheduler = createSuggestionScheduler({ query });

    expect(scheduler.retry()).toBe(false);

    scheduler.update("rtx 4060");
    expect(scheduler.retry()).toBe(false);

    vi.advanceTimersByTime(250);
    expect(scheduler.retry()).toBe(false);

    first.reject(new Error("instabilidade"));
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().status).toBe("error");

    expect(scheduler.retry()).toBe(true);
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1]?.[0]).toBe("rtx 4060");
    expect(query.mock.calls[1]?.[1].aborted).toBe(false);
    expect(scheduler.getState()).toEqual({
      status: "loading",
      rawQuery: "rtx 4060",
      query: "rtx 4060",
      items: [],
    });
    expect(scheduler.retry()).toBe(false);

    second.resolve([{ id: "gpu-4060", group: "Produtos", label: "RTX 4060" }]);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "rtx 4060",
      query: "rtx 4060",
      items: [{ id: "gpu-4060", group: "Produtos", label: "RTX 4060" }],
    });
    expect(scheduler.retry()).toBe(false);
  });

  it("permite tentar de novo após invalid-response e aborta retry se o usuário editar", async () => {
    vi.useFakeTimers();
    const retryDeferred = Promise.withResolvers<unknown>();
    const query = vi
      .fn<SuggestionQuery>(() => retryDeferred.promise)
      .mockResolvedValueOnce({ invalido: true })
      .mockReturnValueOnce(retryDeferred.promise)
      .mockResolvedValueOnce([
        { id: "gpu-4070", group: "Produtos", label: "RTX 4070" },
      ]);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx 4060");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().status).toBe("error");

    expect(scheduler.retry()).toBe(true);
    const retrySignal = query.mock.calls[1]?.[1];
    expect(retrySignal?.aborted).toBe(false);

    scheduler.update("rtx 4070");
    expect(retrySignal?.aborted).toBe(true);

    retryDeferred.resolve([
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060 antiga" },
    ]);
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().status).toBe("debouncing");

    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();

    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "rtx 4070",
      query: "rtx 4070",
      items: [{ id: "gpu-4070", group: "Produtos", label: "RTX 4070" }],
    });
  });

  it("repete a consulta quando o mesmo termo volta a ser editado após resultado anterior", async () => {
    vi.useFakeTimers();
    const query = vi
      .fn()
      .mockResolvedValueOnce([
        { id: "gpu-4060", group: "Produtos", label: "RTX 4060 v1" },
      ])
      .mockResolvedValueOnce([
        { id: "gpu-4060", group: "Produtos", label: "RTX 4060 v2" },
      ]);
    const scheduler = createSuggestionScheduler({ query });

    scheduler.update("rtx 4060");
    vi.advanceTimersByTime(250);
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getState().items).toEqual([
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060 v1" },
    ]);

    const repeated = scheduler.update("rtx 4060");
    expect(repeated).toEqual({
      status: "debouncing",
      rawQuery: "rtx 4060",
      query: "rtx 4060",
      items: [],
    });

    vi.advanceTimersByTime(249);
    expect(query).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await Promise.resolve();
    await Promise.resolve();

    expect(query).toHaveBeenCalledTimes(2);
    expect(scheduler.getState()).toEqual({
      status: "ready",
      rawQuery: "rtx 4060",
      query: "rtx 4060",
      items: [{ id: "gpu-4060", group: "Produtos", label: "RTX 4060 v2" }],
    });
  });

  it("para timers pendentes, aborta consultas em voo e bloqueia atualizações após dispose", async () => {
    vi.useFakeTimers();
    const queryBeforeDispose = vi.fn(async () => [
      { id: "gpu-4060", group: "Produtos", label: "RTX 4060" },
    ]);
    const onStateChange = vi.fn();
    const debouncingScheduler = createSuggestionScheduler({
      query: queryBeforeDispose,
      onStateChange,
    });

    debouncingScheduler.update("rtx 4060");
    const callsBeforeDispose = onStateChange.mock.calls.length;
    debouncingScheduler.dispose();
    debouncingScheduler.dispose();

    vi.advanceTimersByTime(500);
    expect(debouncingScheduler.isDisposed()).toBe(true);
    expect(queryBeforeDispose).not.toHaveBeenCalled();

    const frozenState = debouncingScheduler.getState();
    const lateListener = vi.fn();
    const unsubscribe = debouncingScheduler.subscribe(lateListener);
    unsubscribe();
    expect(debouncingScheduler.update("ryzen")).toEqual(frozenState);
    expect(debouncingScheduler.clear()).toEqual(frozenState);
    expect(debouncingScheduler.retry()).toBe(false);
    vi.advanceTimersByTime(500);

    expect(queryBeforeDispose).not.toHaveBeenCalled();
    expect(onStateChange).toHaveBeenCalledTimes(callsBeforeDispose);
    expect(lateListener).not.toHaveBeenCalled();

    const inFlight = Promise.withResolvers<unknown>();
    const queryInFlight = vi.fn<SuggestionQuery>(() => inFlight.promise);
    const loadingListener = vi.fn();
    const loadingScheduler = createSuggestionScheduler({
      query: queryInFlight,
    });
    loadingScheduler.subscribe(loadingListener);

    loadingScheduler.update("ssd 1tb");
    vi.advanceTimersByTime(250);
    const inFlightSignal = queryInFlight.mock.calls[0]?.[1];
    expect(inFlightSignal?.aborted).toBe(false);

    const loadingCallsBeforeDispose = loadingListener.mock.calls.length;
    const stateAtDispose = loadingScheduler.getState();
    loadingScheduler.dispose();

    expect(inFlightSignal?.aborted).toBe(true);
    inFlight.resolve([{ id: "ssd-1tb", group: "Produtos", label: "SSD 1 TB" }]);
    await Promise.resolve();
    await Promise.resolve();

    expect(loadingScheduler.getState()).toEqual(stateAtDispose);
    expect(loadingListener).toHaveBeenCalledTimes(loadingCallsBeforeDispose);

    const rejectedAfterDispose = Promise.withResolvers<unknown>();
    const rejectingScheduler = createSuggestionScheduler({
      query: vi.fn(() => rejectedAfterDispose.promise),
    });
    rejectingScheduler.update("rtx 4080");
    vi.advanceTimersByTime(250);
    const rejectingStateAtDispose = rejectingScheduler.getState();
    rejectingScheduler.dispose();

    rejectedAfterDispose.reject(new Error("erro tardio após dispose"));
    await Promise.resolve();
    await Promise.resolve();

    expect(rejectingScheduler.getState()).toEqual(rejectingStateAtDispose);
  });

  it("interrompe notificações restantes e não agenda timer quando um ouvinte encerra o controlador", () => {
    const schedule = vi.fn(() => () => {});
    const query = vi.fn(async () => []);
    const scheduler = createSuggestionScheduler({
      query,
      clock: { schedule },
    });
    const secondListener = vi.fn();

    scheduler.subscribe((nextState) => {
      if (nextState.status === "debouncing") scheduler.dispose();
    });
    scheduler.subscribe(secondListener);

    scheduler.update("rtx");

    expect(scheduler.isDisposed()).toBe(true);
    expect(secondListener).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });
});
