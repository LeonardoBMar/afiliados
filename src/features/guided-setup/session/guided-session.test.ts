// @vitest-environment jsdom
import { afterEach, describe, expect, test, vi } from "vitest";
import { metricProfiles } from "../metrics/metrics-schemas";
import {
  expireGuidedSession,
  forgetGuidedSession,
  guidedSessionExpired,
  pruneGuidedSessions,
  readGuidedEntry,
  sameGuidedAnswers,
  saveGuidedSession,
  writeGuidedEntry,
  type GuidedSavedSelection,
  type GuidedSession,
} from "./guided-session";

const prefix = "kurotech:guided:v1:";
const oneDayMs = 24 * 60 * 60 * 1000;
const baseNow = 1_797_200_000_000;

const entryId = (index: number) =>
  `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;

const validSelection: GuidedSavedSelection = {
  confirmedTotalCents: 450050,
  choices: [{ partId: "cpu", offerId: "oferta-cpu" }],
  revisionToken: entryId(999),
  visible: true,
  confirmation: "confirmed",
  needsReview: false,
  expanded: ["cpu"],
};

function makeSession(
  index: number,
  overrides: Partial<GuidedSession> = {},
): GuidedSession {
  const id = entryId(index);
  return {
    entryKey: id,
    submission: {
      attemptId: id,
      request: {
        game: "cs2",
        priority: "fluidez",
        resolution: "1080p",
        budgetCents: 450050,
      },
    },
    startedAt: baseNow,
    ...overrides,
  };
}

function setNavigationKey(key?: string) {
  if (key === undefined) {
    Reflect.deleteProperty(window, "navigation");
    return;
  }
  Object.defineProperty(window, "navigation", {
    configurable: true,
    value: { currentEntry: { key } },
  });
}

const originalSessionStorageDescriptor = Object.getOwnPropertyDescriptor(
  window,
  "sessionStorage",
);

afterEach(() => {
  if (originalSessionStorageDescriptor) {
    Object.defineProperty(
      window,
      "sessionStorage",
      originalSessionStorageDescriptor,
    );
  }
  Reflect.deleteProperty(window, "navigation");
  window.history.replaceState(null, "", "/modo-guiado");
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("limpeza da memória", () => {
  test("lida com mapa vazio, aplica fronteira exata de 24h e preserva preserveKey mesmo vencida", () => {
    const empty = new Map<string, GuidedSession>();
    pruneGuidedSessions(empty, baseNow);
    expect(empty.size).toBe(0);

    const memory = new Map<string, GuidedSession>();
    const almostExpired = makeSession(1, { startedAt: baseNow + 1 });
    const exactExpired = makeSession(2, { startedAt: baseNow });
    const pastExpired = makeSession(3, { startedAt: baseNow - 1 });
    const preservedExpired = makeSession(4, { startedAt: baseNow - 1_000 });

    for (const item of [
      almostExpired,
      exactExpired,
      pastExpired,
      preservedExpired,
    ]) {
      memory.set(item.entryKey, item);
    }

    const now = baseNow + oneDayMs;
    expect(guidedSessionExpired(almostExpired, now)).toBe(false);
    expect(
      guidedSessionExpired(makeSession(5, { startedAt: now + 1 }), now),
    ).toBe(true);
    expect(guidedSessionExpired(exactExpired, now)).toBe(true);
    expect(guidedSessionExpired(pastExpired, now)).toBe(true);

    pruneGuidedSessions(memory, now, preservedExpired.entryKey);

    expect(Array.from(memory.keys())).toEqual([
      almostExpired.entryKey,
      preservedExpired.entryKey,
    ]);

    // A leitura da entrada protegida ainda trata sua expiração separadamente.
    window.history.replaceState(
      { guidedAttempt: preservedExpired.entryKey },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    const read = readGuidedEntry(memory, now);
    expect(read.expired).toBe(true);
    expect(read.session).toBeUndefined();
    expect(memory.has(preservedExpired.entryKey)).toBe(false);
    expect(
      window.sessionStorage.getItem(prefix + preservedExpired.entryKey),
    ).toBe("expired");
  });

  test("remove exatamente uma elegível ao atingir 256 na ordem de inserção, após limpar vencidas", () => {
    // 255 válidas: nenhuma é removida.
    const underLimit = new Map<string, GuidedSession>();
    for (let i = 1; i <= 255; i++) {
      const s = makeSession(i);
      underLimit.set(s.entryKey, s);
    }
    pruneGuidedSessions(underLimit, baseNow);
    expect(underLimit.size).toBe(255);

    // 256 válidas com preserveKey na 1ª posição (startedAt mais novo) e 3ª com startedAt mais antigo que a 2ª.
    const atLimit = new Map<string, GuidedSession>();
    const firstProtected = makeSession(1, { startedAt: baseNow + 10_000 });
    const firstEligible = makeSession(2, { startedAt: baseNow + 5_000 });
    const secondEligibleOlder = makeSession(3, { startedAt: baseNow });
    atLimit.set(firstProtected.entryKey, firstProtected);
    atLimit.set(firstEligible.entryKey, firstEligible);
    atLimit.set(secondEligibleOlder.entryKey, secondEligibleOlder);
    for (let i = 4; i <= 256; i++) {
      const s = makeSession(i, { startedAt: baseNow + 1_000 });
      atLimit.set(s.entryKey, s);
    }
    // Acessar firstEligible não altera a ordem de inserção do Map.
    expect(atLimit.get(firstEligible.entryKey)).toBe(firstEligible);

    pruneGuidedSessions(atLimit, baseNow + 10_000, firstProtected.entryKey);
    expect(atLimit.size).toBe(255);
    expect(atLimit.has(firstProtected.entryKey)).toBe(true);
    expect(atLimit.has(firstEligible.entryKey)).toBe(false);
    expect(atLimit.has(secondEligibleOlder.entryKey)).toBe(true);

    // 257 válidas sem preserveKey: remove exatamente uma entrada (ficam 256).
    const overLimit = new Map<string, GuidedSession>();
    for (let i = 1; i <= 257; i++) {
      const s = makeSession(i);
      overLimit.set(s.entryKey, s);
    }
    pruneGuidedSessions(overLimit, baseNow);
    expect(overLimit.size).toBe(256);
    expect(overLimit.has(entryId(1))).toBe(false);
    expect(overLimit.has(entryId(2))).toBe(true);
    expect(overLimit.has(entryId(257))).toBe(true);

    // Remoção de vencidas ocorre antes da capacidade: 255 válidas + 2 vencidas preservam todas as válidas.
    const mixed = new Map<string, GuidedSession>();
    for (let i = 1; i <= 255; i++) {
      const s = makeSession(i, { startedAt: baseNow + 1 });
      mixed.set(s.entryKey, s);
    }
    mixed.set(entryId(300), makeSession(300, { startedAt: baseNow }));
    mixed.set(entryId(301), makeSession(301, { startedAt: baseNow - 10 }));
    pruneGuidedSessions(mixed, baseNow + oneDayMs);
    expect(mixed.size).toBe(255);
    expect(mixed.has(entryId(1))).toBe(true);
    expect(mixed.has(entryId(300))).toBe(false);
    expect(mixed.has(entryId(301))).toBe(false);
  });
});

describe("limpeza do armazenamento da aba", () => {
  test("restringe a poda ao prefixo exato e ignora preserveKey antes de ler, remover, marcar ou contar", () => {
    const storage = window.sessionStorage;
    storage.setItem("outra-jornada", "ok");
    storage.setItem("kurotech:guided:v2:abc", "outra-versao");
    storage.setItem("kurotech:guided:v1", "sem-dois-pontos");
    storage.setItem("kurotech:guided:v10:abc", "prefixo-parecido");

    // preserveKey vencida não é marcada nem removida.
    const protectedExpired = makeSession(1, { startedAt: baseNow });
    storage.setItem(
      prefix + protectedExpired.entryKey,
      JSON.stringify(protectedExpired),
    );
    pruneGuidedSessions(
      new Map(),
      baseNow + oneDayMs,
      protectedExpired.entryKey,
    );
    expect(storage.getItem(prefix + protectedExpired.entryKey)).toBe(
      JSON.stringify(protectedExpired),
    );
    expect(storage.getItem("outra-jornada")).toBe("ok");
    expect(storage.getItem("kurotech:guided:v2:abc")).toBe("outra-versao");
    expect(storage.getItem("kurotech:guided:v1")).toBe("sem-dois-pontos");
    expect(storage.getItem("kurotech:guided:v10:abc")).toBe("prefixo-parecido");

    // preserveKey inválida também é ignorada (não removida).
    const invalidProtectedKey = entryId(2);
    storage.setItem(prefix + invalidProtectedKey, "{invalido");
    pruneGuidedSessions(new Map(), baseNow + oneDayMs, invalidProtectedKey);
    expect(storage.getItem(prefix + invalidProtectedKey)).toBe("{invalido");

    // preserveKey já marcada como "expired" não consome a cota de 256 marcadores.
    storage.clear();
    const protectedMarkerKey = entryId(900);
    for (let i = 1; i <= 256; i++) {
      storage.setItem(prefix + entryId(i), "expired");
    }
    storage.setItem(prefix + protectedMarkerKey, "expired");
    pruneGuidedSessions(new Map(), baseNow + oneDayMs, protectedMarkerKey);
    expect(storage.getItem(prefix + protectedMarkerKey)).toBe("expired");
    expect(storage.getItem(prefix + entryId(1))).toBe("expired");
    expect(storage.length).toBe(257);
  });

  test("percorre em ordem inversa sem saltar inválidos adjacentes e converte vencidos sem regravar marcadores", () => {
    const storage = window.sessionStorage;
    const valid = makeSession(1, { startedAt: baseNow + 1 });
    const expired = makeSession(2, { startedAt: baseNow });
    const mismatched = makeSession(3, { entryKey: entryId(99) });
    const existingMarkerKey = entryId(4);

    storage.setItem(prefix + entryId(10), "{corrompido-1");
    storage.setItem(prefix + entryId(11), "{corrompido-2");
    storage.setItem(prefix + entryId(12), JSON.stringify({ invalido: true }));
    storage.setItem(prefix + entryId(3), JSON.stringify(mismatched));
    storage.setItem(prefix + valid.entryKey, JSON.stringify(valid));
    storage.setItem(prefix + expired.entryKey, JSON.stringify(expired));
    storage.setItem(prefix + existingMarkerKey, "expired");

    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    pruneGuidedSessions(new Map(), baseNow + oneDayMs);

    // Todos os inválidos (inclusive adjacentes e entryKey divergente) foram removidos.
    expect(storage.getItem(prefix + entryId(10))).toBeNull();
    expect(storage.getItem(prefix + entryId(11))).toBeNull();
    expect(storage.getItem(prefix + entryId(12))).toBeNull();
    expect(storage.getItem(prefix + entryId(3))).toBeNull();

    // Sessão válida permanece intacta.
    expect(storage.getItem(prefix + valid.entryKey)).toBe(
      JSON.stringify(valid),
    );
    // Sessão recém-vencida foi convertida em "expired"; marcador existente não foi regravado.
    expect(storage.getItem(prefix + expired.entryKey)).toBe("expired");
    expect(storage.getItem(prefix + existingMarkerKey)).toBe("expired");
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(setItemSpy).toHaveBeenCalledWith(
      prefix + expired.entryKey,
      "expired",
    );
  });

  test("compartilha cota de 256 marcadores entre expired e recém-vencidas no percurso inverso, sem limitar válidas", () => {
    const storage = window.sessionStorage;
    const now = baseNow + oneDayMs;

    // 255 expiradas (130 marcadores + 125 recém-vencidas): todas retidas.
    for (let i = 1; i <= 130; i++) {
      storage.setItem(prefix + entryId(i), "expired");
    }
    for (let i = 131; i <= 255; i++) {
      storage.setItem(
        prefix + entryId(i),
        JSON.stringify(makeSession(i, { startedAt: baseNow })),
      );
    }
    pruneGuidedSessions(new Map(), now);
    expect(storage.length).toBe(255);
    expect(storage.getItem(prefix + entryId(1))).toBe("expired");
    expect(storage.getItem(prefix + entryId(255))).toBe("expired");

    // 256 expiradas: exatamente 256 retidas.
    storage.setItem(
      prefix + entryId(256),
      JSON.stringify(makeSession(256, { startedAt: baseNow })),
    );
    pruneGuidedSessions(new Map(), now);
    expect(storage.length).toBe(256);
    expect(storage.getItem(prefix + entryId(1))).toBe("expired");
    expect(storage.getItem(prefix + entryId(256))).toBe("expired");

    // 257 expiradas + 260 válidas + externa + inválida:
    // os 256 primeiros no percurso inverso são mantidos, o 257º (menor índice) é removido,
    // e as 260 válidas não consomem a cota de marcadores.
    storage.clear();
    storage.setItem("externa", "ok");
    storage.setItem(prefix + entryId(901), "{quebrado");
    for (let i = 1; i <= 130; i++) {
      storage.setItem(prefix + entryId(i), "expired");
    }
    for (let i = 131; i <= 257; i++) {
      storage.setItem(
        prefix + entryId(i),
        JSON.stringify(makeSession(i, { startedAt: baseNow })),
      );
    }
    for (let i = 500; i < 760; i++) {
      storage.setItem(
        prefix + entryId(i),
        JSON.stringify(makeSession(i, { startedAt: baseNow + 1 })),
      );
    }

    const orderedExpiredKeys: string[] = [];
    for (let index = storage.length - 1; index >= 0; index--) {
      const storageKey = storage.key(index);
      if (!storageKey?.startsWith(prefix)) continue;
      const id = storageKey.slice(prefix.length);
      if (id === entryId(901)) continue;
      const raw = storage.getItem(storageKey);
      if (raw === "expired" || (raw && raw.includes(`"startedAt":${baseNow}`)))
        orderedExpiredKeys.push(storageKey);
    }
    expect(orderedExpiredKeys).toHaveLength(257);
    const evictedKey = orderedExpiredKeys[256];
    const keptBoundaryKey = orderedExpiredKeys[255];

    pruneGuidedSessions(new Map(), now);

    expect(storage.getItem("externa")).toBe("ok");
    expect(storage.getItem(prefix + entryId(901))).toBeNull();
    expect(storage.getItem(evictedKey!)).toBeNull();
    expect(storage.getItem(keptBoundaryKey!)).toBe("expired");

    let expiredMarkers = 0;
    let validSessions = 0;
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)!;
      if (!key.startsWith(prefix)) continue;
      if (storage.getItem(key) === "expired") expiredMarkers++;
      else validSessions++;
    }
    expect(expiredMarkers).toBe(256);
    expect(validSessions).toBe(260);
  });
});

describe("leitura, identidade, recuperação e ciclo de vida", () => {
  test("vincula a sessão à preferência confirmada e restaura a alternativa exibida separadamente", () => {
    const session = makeSession(1, { displayed: "parts" });
    session.submission.request = {
      purpose: "study-work",
      workload: "cotidiano",
      budgetCents: 470_000,
      preference: "desktop",
      readyOnly: true,
    };
    session.entryKey = writeGuidedEntry("pushState", session.submission);
    expect(window.location.search).toBe(
      "?uso=estudo&perfil=cotidiano&orcamento=4700&modalidade=montado&pronto=1",
    );
    saveGuidedSession(new Map(), session, baseNow);
    expect(readGuidedEntry(new Map(), baseNow).session).toEqual(session);
    window.history.replaceState(
      window.history.state,
      "",
      window.location.search.replace("&pronto=1", ""),
    );
    expect(readGuidedEntry(new Map(), baseNow).session).toBeUndefined();
    window.history.replaceState(
      window.history.state,
      "",
      window.location.search.replace("montado", "pecas"),
    );
    expect(readGuidedEntry(new Map(), baseNow).session).toBeUndefined();
  });
  test.each(metricProfiles)(
    "restaura %j sem renovar a confirmação original",
    (profile) => {
      const session = makeSession(1);
      session.submission.request =
        "game" in profile
          ? { ...profile, resolution: "1080p", budgetCents: 462_000 }
          : { ...profile, budgetCents: 462_000 };
      session.entryKey = writeGuidedEntry("pushState", session.submission);
      saveGuidedSession(new Map(), session, baseNow);
      const deadline = baseNow + oneDayMs;
      const restored = readGuidedEntry(new Map(), deadline - 1);
      expect(restored.session).toEqual(session);
      expect(window.location.search).not.toContain(
        session.submission.attemptId,
      );
      const expired = readGuidedEntry(new Map(), deadline);
      expect(expired.expired).toBe(true);
      expect(expired.session).toBeUndefined();
    },
  );

  test("prioriza Navigation API sobre history.state e faz fallback para UUID v4 válido", () => {
    const attempt = makeSession(1);
    setNavigationKey("nav-entry-1");

    const writtenKey = writeGuidedEntry("pushState", attempt.submission);
    expect(writtenKey).toBe("nav-entry-1");
    expect(window.location.search).toBe(
      "?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    expect(window.location.search).not.toContain(attempt.submission.attemptId);

    const navSession = makeSession(1, { entryKey: "nav-entry-1" });
    const historySession = makeSession(2, {
      entryKey: attempt.submission.attemptId,
      submission: {
        ...attempt.submission,
        attemptId: entryId(2),
      },
    });
    window.sessionStorage.setItem(
      prefix + navSession.entryKey,
      JSON.stringify(navSession),
    );
    window.sessionStorage.setItem(
      prefix + historySession.entryKey,
      JSON.stringify(historySession),
    );

    const fromNav = readGuidedEntry(new Map(), baseNow);
    expect(fromNav.session?.entryKey).toBe("nav-entry-1");

    // Chave nativa vazia/inválida cai no fallback de history.state.guidedAttempt.
    setNavigationKey("");
    const fromHistory = readGuidedEntry(new Map(), baseNow);
    expect(fromHistory.session?.entryKey).toBe(attempt.submission.attemptId);

    // history.state.guidedAttempt não-UUID e URL copiada sem vínculo retornam apenas answers.
    setNavigationKey(undefined);
    window.history.replaceState(
      { guidedAttempt: "nao-e-uuid" },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    const noLink = readGuidedEntry(new Map(), baseNow);
    expect(noLink).toEqual({
      answers: { game: "cs2", priority: "fluidez", budgetCents: 450050 },
    });
  });

  test("prioriza memória sobre Storage, valida jogo/prioridade/orçamento e descarta selection ou position inválidos", () => {
    const base = makeSession(10);
    const memorySession = makeSession(10, {
      position: { focus: "memoria", x: 10, y: 20 },
    });
    const memory = new Map([[memorySession.entryKey, memorySession]]);
    window.sessionStorage.setItem(prefix + base.entryKey, "expired");
    window.history.replaceState(
      { guidedAttempt: base.entryKey },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );

    // Memória tem precedência sobre sessionStorage (mesmo com marcador expired no Storage).
    const fromMemory = readGuidedEntry(memory, baseNow);
    expect(fromMemory.session?.position).toEqual({
      focus: "memoria",
      x: 10,
      y: 20,
    });

    // Divergência isolada em jogo, prioridade ou orçamento impede reutilização.
    expect(
      sameGuidedAnswers(null, {
        game: "cs2",
        priority: "fluidez",
        budgetCents: 450050,
      }),
    ).toBe(false);
    for (const query of [
      "?jogo=valorant&prioridade=fluidez&orcamento=4500.5",
      "?jogo=cs2&prioridade=qualidade&orcamento=4500.5",
      "?jogo=cs2&prioridade=fluidez&orcamento=4500.51",
    ]) {
      window.history.replaceState(
        { guidedAttempt: base.entryKey },
        "",
        `/modo-guiado${query}`,
      );
      const mismatched = readGuidedEntry(memory, baseNow + oneDayMs);
      expect(mismatched.session).toBeUndefined();
      expect(mismatched.expired).toBeUndefined();
    }

    // Registro no Storage com entryKey divergente é rejeitado na leitura.
    const wrongKeySession = makeSession(11, { entryKey: entryId(999) });
    window.sessionStorage.setItem(
      prefix + entryId(11),
      JSON.stringify(wrongKeySession),
    );
    window.history.replaceState(
      { guidedAttempt: entryId(11) },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    expect(readGuidedEntry(new Map(), baseNow).session).toBeUndefined();

    // selection inválida é descartada preservando a sessão e position válida.
    const badSelection = {
      ...makeSession(12),
      selection: { confirmedTotalCents: -1 },
      position: { focus: "oferta-1", x: 5, y: 120 },
    };
    window.sessionStorage.setItem(
      prefix + entryId(12),
      JSON.stringify(badSelection),
    );
    window.history.replaceState(
      { guidedAttempt: entryId(12) },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    const readBadSelection = readGuidedEntry(new Map(), baseNow);
    expect(readBadSelection.session?.entryKey).toBe(entryId(12));
    expect(readBadSelection.session?.selection).toBeUndefined();
    expect(readBadSelection.session?.position).toEqual({
      focus: "oferta-1",
      x: 5,
      y: 120,
    });

    // position inválida é descartada preservando a sessão e selection válida.
    const badPosition = {
      ...makeSession(13),
      selection: validSelection,
      position: { x: "invalido", y: 0 },
    };
    window.sessionStorage.setItem(
      prefix + entryId(13),
      JSON.stringify(badPosition),
    );
    window.history.replaceState(
      { guidedAttempt: entryId(13) },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    const readBadPosition = readGuidedEntry(new Map(), baseNow);
    expect(readBadPosition.session?.entryKey).toBe(entryId(13));
    expect(readBadPosition.session?.selection).toEqual(validSelection);
    expect(readBadPosition.session?.position).toBeUndefined();
  });

  test("diferencia salvar, esquecer e expirar sem renovar sessão vencida", () => {
    const memory = new Map<string, GuidedSession>();
    const session = makeSession(20);

    // Salvar sessão já vencida não grava em memória nem no Storage.
    saveGuidedSession(memory, session, baseNow + oneDayMs);
    expect(memory.size).toBe(0);
    expect(window.sessionStorage.getItem(prefix + session.entryKey)).toBeNull();

    // Salvar sessão válida grava nos dois e atualizar posição preserva startedAt original.
    saveGuidedSession(memory, session, baseNow);
    expect(memory.get(session.entryKey)).toEqual(session);
    const updated: GuidedSession = {
      ...session,
      position: { focus: "btn", x: 0, y: 100 },
    };
    saveGuidedSession(memory, updated, baseNow + oneDayMs - 1);
    expect(memory.get(session.entryKey)?.startedAt).toBe(baseNow);
    expect(guidedSessionExpired(updated, baseNow + oneDayMs)).toBe(true);

    // Esquecer remove da memória e do Storage.
    forgetGuidedSession(memory, updated);
    expect(memory.has(session.entryKey)).toBe(false);
    expect(window.sessionStorage.getItem(prefix + session.entryKey)).toBeNull();

    // Expirar remove da memória e grava marcador literal "expired".
    saveGuidedSession(memory, session, baseNow);
    expireGuidedSession(memory, session);
    expect(memory.has(session.entryKey)).toBe(false);
    expect(window.sessionStorage.getItem(prefix + session.entryKey)).toBe(
      "expired",
    );

    // Ler marcador "expired" retorna { answers, expired: true }.
    window.history.replaceState(
      { guidedAttempt: session.entryKey },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    expect(readGuidedEntry(memory, baseNow)).toEqual({
      answers: { game: "cs2", priority: "fluidez", budgetCents: 450050 },
      expired: true,
    });
  });
});

describe("armazenamento indisponível", () => {
  test("preserva poda e salvamento em memória quando sessionStorage está bloqueado ou falha", () => {
    const memory = new Map<string, GuidedSession>();
    const expired = makeSession(30, { startedAt: baseNow });
    const active = makeSession(31, { startedAt: baseNow + 1 });
    memory.set(expired.entryKey, expired);
    memory.set(active.entryKey, active);

    // Acesso bloqueado a window.sessionStorage não impede limpeza em memória.
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get() {
        throw new DOMException("Bloqueado", "SecurityError");
      },
    });
    pruneGuidedSessions(memory, baseNow + oneDayMs);
    expect(Array.from(memory.keys())).toEqual([active.entryKey]);

    // Restaura Storage e simula falhas individuais em setItem, removeItem, getItem e key.
    if (originalSessionStorageDescriptor) {
      Object.defineProperty(
        window,
        "sessionStorage",
        originalSessionStorageDescriptor,
      );
    }

    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Sem espaço", "QuotaExceededError");
    });
    const saved = makeSession(32);
    saveGuidedSession(memory, saved, baseNow);
    expect(memory.get(saved.entryKey)).toEqual(saved);
    expireGuidedSession(memory, saved);
    expect(memory.has(saved.entryKey)).toBe(false);

    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new DOMException("Bloqueado", "SecurityError");
    });
    memory.set(saved.entryKey, saved);
    forgetGuidedSession(memory, saved);
    expect(memory.has(saved.entryKey)).toBe(false);

    // Falha de getItem em readGuidedEntry não propaga exceção.
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Erro transitório", "SecurityError");
    });
    window.history.replaceState(
      { guidedAttempt: entryId(40) },
      "",
      "/modo-guiado?jogo=cs2&prioridade=fluidez&orcamento=4500.5",
    );
    expect(readGuidedEntry(new Map(), baseNow)).toEqual({
      answers: { game: "cs2", priority: "fluidez", budgetCents: 450050 },
    });

    // Falha na enumeração storage.key interrompe apenas a varredura externa após limpar memória.
    vi.restoreAllMocks();
    window.sessionStorage.setItem(prefix + entryId(41), "expired");
    vi.spyOn(Storage.prototype, "key").mockImplementation(() => {
      throw new DOMException("Enumeração bloqueada", "SecurityError");
    });
    const mem2 = new Map<string, GuidedSession>([
      [entryId(42), makeSession(42, { startedAt: baseNow })],
    ]);
    expect(() => pruneGuidedSessions(mem2, baseNow + oneDayMs)).not.toThrow();
    expect(mem2.size).toBe(0);
  });
});
