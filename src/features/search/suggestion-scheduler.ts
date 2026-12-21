import { z } from "zod";

export const suggestionMinQueryLength = 2;
export const suggestionDebounceMs = 250;
export const suggestionMaxItems = 8;

const nonBlankStringSchema = z
  .string()
  .refine((value) => value.trim().length > 0, "Texto obrigatório.");

export const suggestionInputSchema = z.string();

export const suggestionOptionSchema = z.strictObject({
  // Fontes com IDs próprios por tipo informam kind. O grupo é só apresentação.
  kind: nonBlankStringSchema.optional(),
  id: nonBlankStringSchema,
  group: nonBlankStringSchema,
  label: nonBlankStringSchema,
});

export type SuggestionOption = z.infer<typeof suggestionOptionSchema>;

export const suggestionSchedulerConfigSchema = z.strictObject({
  debounceMs: z.int().nonnegative().default(suggestionDebounceMs),
  minQueryLength: z
    .int()
    .min(suggestionMinQueryLength)
    .default(suggestionMinQueryLength),
  maxSuggestions: z
    .int()
    .positive()
    .max(suggestionMaxItems)
    .default(suggestionMaxItems),
});

export type SuggestionSchedulerConfig = z.infer<
  typeof suggestionSchedulerConfigSchema
>;

export type SuggestionClock = {
  schedule: (callback: () => void, delayMs: number) => () => void;
};

export type SuggestionQuery = (
  query: string,
  signal: AbortSignal,
) => Promise<unknown>;

export type SuggestionErrorReason = "query-failed" | "invalid-response";

type StateContext = {
  readonly rawQuery: string;
  readonly query: string;
};

type EmptyStatus = "idle" | "debouncing" | "loading" | "empty";

export type SuggestionSchedulerState<
  TSuggestion extends SuggestionOption = SuggestionOption,
> =
  | (StateContext & {
      readonly status: EmptyStatus;
      readonly items: readonly [];
    })
  | (StateContext & {
      readonly status: "ready";
      readonly items: readonly TSuggestion[];
    })
  | (StateContext & {
      readonly status: "error";
      readonly items: readonly [];
      readonly reason: SuggestionErrorReason;
      readonly error: unknown;
    });

export type SuggestionSchedulerListener<
  TSuggestion extends SuggestionOption = SuggestionOption,
> = (state: SuggestionSchedulerState<TSuggestion>) => void;

type BaseSuggestionSchedulerOptions<TSuggestion extends SuggestionOption> = {
  query: SuggestionQuery;
  clock?: SuggestionClock;
  debounceMs?: number;
  minQueryLength?: number;
  maxSuggestions?: number;
  onStateChange?: SuggestionSchedulerListener<TSuggestion>;
};

export type CreateDefaultSuggestionSchedulerOptions =
  BaseSuggestionSchedulerOptions<SuggestionOption> & {
    itemSchema?: undefined;
  };

export type CreateCustomSuggestionSchedulerOptions<
  TSuggestion extends SuggestionOption,
> = BaseSuggestionSchedulerOptions<TSuggestion> & {
  itemSchema: z.ZodType<TSuggestion>;
};

export type CreateSuggestionSchedulerOptions<
  TSuggestion extends SuggestionOption = SuggestionOption,
> =
  | CreateDefaultSuggestionSchedulerOptions
  | CreateCustomSuggestionSchedulerOptions<TSuggestion>;

export type SuggestionScheduler<
  TSuggestion extends SuggestionOption = SuggestionOption,
> = {
  getState: () => SuggestionSchedulerState<TSuggestion>;
  subscribe: (listener: SuggestionSchedulerListener<TSuggestion>) => () => void;
  update: (rawQuery: unknown) => SuggestionSchedulerState<TSuggestion>;
  clear: () => SuggestionSchedulerState<TSuggestion>;
  retry: () => boolean;
  dispose: () => void;
  isDisposed: () => boolean;
};

type ActiveRequest = {
  readonly version: number;
  readonly rawQuery: string;
  readonly query: string;
};

type ResolvedControllerOptions<TSuggestion extends SuggestionOption> = {
  readonly query: SuggestionQuery;
  readonly clock: SuggestionClock;
  readonly config: SuggestionSchedulerConfig;
  readonly responseSchema: z.ZodType<TSuggestion[]>;
  readonly onStateChange?: SuggestionSchedulerListener<TSuggestion>;
};

const emptyItems: readonly [] = Object.freeze([]);

const baseOptionContract = z.object(suggestionOptionSchema.shape);

const queryFunctionSchema = z.custom<SuggestionQuery>(
  (value) => typeof value === "function",
  "A função de consulta é obrigatória.",
);

const clockSchema = z.strictObject({
  schedule: z.custom<SuggestionClock["schedule"]>(
    (value) => typeof value === "function",
    "O relógio deve fornecer schedule.",
  ),
});

const defaultClock: SuggestionClock = {
  schedule(callback, delayMs) {
    const timerId = globalThis.setTimeout(callback, delayMs);
    return () => globalThis.clearTimeout(timerId);
  },
};

function createEmptyState(
  status: EmptyStatus,
  rawQuery = "",
  query = "",
): SuggestionSchedulerState<never> {
  return Object.freeze({ status, rawQuery, query, items: emptyItems });
}

const graphemes = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });

function hasMinimumLength(value: string, minimum: number): boolean {
  let count = 0;
  for (const { segment } of graphemes.segment(value)) {
    // Um grafema apenas de marcas, espaços ou caracteres invisíveis não conta.
    if (!/[^\p{C}\p{M}\p{Z}\p{Default_Ignorable_Code_Point}]/u.test(segment))
      continue;
    if (++count >= minimum) return true;
  }
  return false;
}

function selectUniqueSuggestions<TSuggestion extends SuggestionOption>(
  items: readonly TSuggestion[],
  maxSuggestions: number,
): readonly TSuggestion[] {
  const seen = new Set<string>();
  const uniqueItems: TSuggestion[] = [];

  for (const item of items) {
    const key = JSON.stringify([item.kind, item.id]);
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueItems.push(item);
    if (uniqueItems.length >= maxSuggestions) break;
  }

  return Object.freeze(uniqueItems);
}

function buildResponseSchema<TSuggestion extends SuggestionOption>(
  itemSchema: z.ZodType<TSuggestion>,
): z.ZodType<TSuggestion[]> {
  return z.array(
    itemSchema.refine(
      (item) => baseOptionContract.safeParse(item).success,
      "Sugestão fora do contrato mínimo.",
    ),
  );
}

class SuggestionSchedulerController<TSuggestion extends SuggestionOption> {
  private readonly query: SuggestionQuery;
  private readonly clock: SuggestionClock;
  private readonly config: SuggestionSchedulerConfig;
  private readonly responseSchema: z.ZodType<TSuggestion[]>;
  private readonly listeners = new Set<
    SuggestionSchedulerListener<TSuggestion>
  >();

  private state: SuggestionSchedulerState<TSuggestion> =
    createEmptyState("idle");
  private cancelTimer: (() => void) | null = null;
  private activeController: AbortController | null = null;
  private version = 0;
  private disposed = false;

  constructor(options: ResolvedControllerOptions<TSuggestion>) {
    this.query = options.query;
    this.clock = options.clock;
    this.config = options.config;
    this.responseSchema = options.responseSchema;
    if (options.onStateChange) this.listeners.add(options.onStateChange);
  }

  getState(): SuggestionSchedulerState<TSuggestion> {
    return this.state;
  }

  isDisposed(): boolean {
    return this.disposed;
  }

  subscribe(listener: SuggestionSchedulerListener<TSuggestion>): () => void {
    if (this.disposed) return () => {};
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  update(rawQuery: unknown): SuggestionSchedulerState<TSuggestion> {
    if (this.disposed) return this.state;
    const parsedInput = suggestionInputSchema.parse(rawQuery);
    const trimmedQuery = parsedInput.trim();
    const nextVersion = this.invalidatePending();
    if (!this.isCurrent(nextVersion)) return this.state;

    if (!hasMinimumLength(trimmedQuery, this.config.minQueryLength)) {
      this.publish(createEmptyState("idle", parsedInput, trimmedQuery));
      return this.state;
    }

    this.publish(createEmptyState("debouncing", parsedInput, trimmedQuery));
    if (!this.isCurrent(nextVersion)) return this.state;

    this.cancelTimer = this.clock.schedule(() => {
      if (!this.isCurrent(nextVersion)) return;
      this.cancelTimer = null;
      this.startQuery({
        version: nextVersion,
        rawQuery: parsedInput,
        query: trimmedQuery,
      });
    }, this.config.debounceMs);

    return this.state;
  }

  clear(): SuggestionSchedulerState<TSuggestion> {
    return this.update("");
  }

  retry(): boolean {
    if (this.disposed || this.state.status !== "error") return false;
    const { rawQuery, query } = this.state;
    const nextVersion = this.invalidatePending();
    this.startQuery({ version: nextVersion, rawQuery, query });
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.invalidatePending();
    this.listeners.clear();
  }

  private isCurrent(version: number): boolean {
    return !this.disposed && this.version === version;
  }

  private invalidatePending(): number {
    // Cancelar pode disparar outra edição síncrona pelos ouvintes de abort.
    const version = ++this.version;
    const { cancelTimer, activeController } = this;
    this.cancelTimer = null;
    this.activeController = null;
    cancelTimer?.();
    activeController?.abort();
    return version;
  }

  private startQuery(request: ActiveRequest): void {
    this.publish(createEmptyState("loading", request.rawQuery, request.query));
    if (!this.isCurrent(request.version)) return;

    const controller = new AbortController();
    this.activeController = controller;

    let pending: Promise<unknown>;
    try {
      pending = Promise.resolve(this.query(request.query, controller.signal));
    } catch (error) {
      this.clearController(controller);
      this.finishError(request, "query-failed", error);
      return;
    }

    pending.then(
      (rawResult) => this.handleSettled(request, controller, rawResult, true),
      (error: unknown) => this.handleSettled(request, controller, error, false),
    );
  }

  private clearController(controller: AbortController): void {
    if (this.activeController === controller) this.activeController = null;
  }

  private handleSettled(
    request: ActiveRequest,
    controller: AbortController,
    outcome: unknown,
    ok: boolean,
  ): void {
    if (!this.isCurrent(request.version) || controller.signal.aborted) return;
    this.clearController(controller);
    if (ok) this.finishSuccess(request, outcome);
    else this.finishError(request, "query-failed", outcome);
  }

  private finishSuccess(request: ActiveRequest, rawResult: unknown): void {
    if (!this.isCurrent(request.version)) return;
    const parsed = this.responseSchema.safeParse(rawResult);
    if (!parsed.success) {
      this.finishError(request, "invalid-response", parsed.error);
      return;
    }

    const items = selectUniqueSuggestions(
      parsed.data,
      this.config.maxSuggestions,
    );
    if (items.length === 0) {
      this.publish(createEmptyState("empty", request.rawQuery, request.query));
      return;
    }

    this.publish(
      Object.freeze({
        status: "ready" as const,
        rawQuery: request.rawQuery,
        query: request.query,
        items,
      }),
    );
  }

  private finishError(
    request: ActiveRequest,
    reason: SuggestionErrorReason,
    error: unknown,
  ): void {
    if (!this.isCurrent(request.version)) return;
    this.publish(
      Object.freeze({
        status: "error" as const,
        rawQuery: request.rawQuery,
        query: request.query,
        items: emptyItems,
        reason,
        error,
      }),
    );
  }

  private publish(nextState: SuggestionSchedulerState<TSuggestion>): void {
    if (this.disposed) return;
    this.state = nextState;
    for (const listener of [...this.listeners]) {
      if (this.disposed || this.state !== nextState) return;
      if (this.listeners.has(listener)) listener(nextState);
    }
  }
}

function buildScheduler<TSuggestion extends SuggestionOption>(
  options: BaseSuggestionSchedulerOptions<TSuggestion>,
  itemSchema: z.ZodType<TSuggestion>,
): SuggestionScheduler<TSuggestion> {
  const config = suggestionSchedulerConfigSchema.parse({
    debounceMs: options.debounceMs,
    minQueryLength: options.minQueryLength,
    maxSuggestions: options.maxSuggestions,
  });
  const query = queryFunctionSchema.parse(options.query);
  const clock =
    options.clock === undefined
      ? defaultClock
      : clockSchema.parse(options.clock);

  const controller = new SuggestionSchedulerController({
    query,
    clock,
    config,
    responseSchema: buildResponseSchema(itemSchema),
    onStateChange: options.onStateChange,
  });

  return {
    getState() {
      return controller.getState();
    },
    subscribe(listener) {
      return controller.subscribe(listener);
    },
    update(rawQuery) {
      return controller.update(rawQuery);
    },
    clear() {
      return controller.clear();
    },
    retry() {
      return controller.retry();
    },
    dispose() {
      return controller.dispose();
    },
    isDisposed() {
      return controller.isDisposed();
    },
  };
}

export function createSuggestionScheduler(
  options: CreateDefaultSuggestionSchedulerOptions,
): SuggestionScheduler<SuggestionOption>;
export function createSuggestionScheduler<TSuggestion extends SuggestionOption>(
  options: CreateCustomSuggestionSchedulerOptions<TSuggestion>,
): SuggestionScheduler<TSuggestion>;
export function createSuggestionScheduler<
  TSuggestion extends SuggestionOption = SuggestionOption,
>(
  options: CreateSuggestionSchedulerOptions<TSuggestion>,
): SuggestionScheduler<SuggestionOption> | SuggestionScheduler<TSuggestion> {
  if (options.itemSchema) {
    return buildScheduler(options, options.itemSchema);
  }
  return buildScheduler(options, suggestionOptionSchema);
}
