import { z } from "zod";
import { readGuidedAnswers } from "@/features/recommendations/url-answers";
import { formatDecimalBudget } from "@/lib/brl-budget";
import { dialogEntry, nativeEntryKey } from "@/lib/dialog-history";
import {
  guidedHistoryKey as historyKey,
  guidedSessionPrefix as prefix,
} from "@/lib/guided-storage-keys";
import { guidedReconfirmationSelectionSchema } from "../reconfirmation/reconfirmation-schemas";
import {
  guidedDemoReadSchema,
  guidedRecoveryMs,
  guidedSubmissionSchema,
} from "../schemas";
import type { GuidedRequest } from "@/features/catalog/schemas";
import type { GuidedAnswers } from "@/features/recommendations/url-answers";

const savedSelectionSchema = guidedReconfirmationSelectionSchema
  .omit({ targetPartId: true })
  .safeExtend({
    revisionToken: z.uuidv4(),
    visible: z.boolean(),
    confirmation: z.enum(["pending", "confirmed"]).optional(),
    needsReview: z.boolean(),
    pendingReview: z
      .strictObject({
        title: z.enum(["A configuração mudou", "As condições mudaram"]),
        details: z.array(z.string().min(1).max(512)).min(1).max(100),
      })
      .optional(),
    expanded: z.array(z.string()),
  });
export type GuidedSavedSelection = z.infer<typeof savedSelectionSchema>;
export type GuidedDemoContext = z.infer<typeof demoSchema>;

const demoSchema = guidedDemoReadSchema.omit({ submission: true });
const positionSchema = z.strictObject({
  focus: z.string().optional(),
  x: z.number(),
  y: z.number(),
});
export type GuidedPosition = z.infer<typeof positionSchema>;

const sessionSchema = z.strictObject({
  entryKey: z.string().min(1),
  submission: guidedSubmissionSchema,
  startedAt: z.int().nonnegative(),
  demo: demoSchema.optional(),
  selection: z.unknown().optional(),
  position: z.unknown().optional(),
});
type SavedSession = z.infer<typeof sessionSchema>;
export type GuidedSession = Omit<SavedSession, "selection" | "position"> & {
  selection?: GuidedSavedSelection;
  position?: GuidedPosition;
};

const expiredEntry = "expired";
const memoryLimit = 256;

const entrySchema = z.object({
  [historyKey]: z.uuidv4().optional(),
});
export function sameGuidedAnswers(
  request: GuidedRequest | null,
  answers: GuidedAnswers,
) {
  return (
    request !== null &&
    request.budgetCents === answers.budgetCents &&
    (request.purpose === "study-work"
      ? answers.purpose === "study-work" &&
        request.workload === answers.workload
      : answers.purpose !== "study-work" &&
        request.game === answers.game &&
        request.priority === answers.priority)
  );
}

function entryKey() {
  const state: unknown = window.history.state;
  return (
    dialogEntry()?.source ??
    nativeEntryKey() ??
    entrySchema.safeParse(state).data?.[historyKey]
  );
}

type Mode = "pushState" | "replaceState";
type Submission = GuidedSession["submission"];

export function writeGuidedEntry(mode: Mode, submission: Submission): string;
export function writeGuidedEntry(
  mode: Mode,
  submission?: Submission,
): string | undefined;
export function writeGuidedEntry(mode: Mode, submission?: Submission) {
  const { pathname } = window.location;
  const params = new URLSearchParams();
  const request = submission?.request;
  if (request) {
    if (request.purpose === "study-work") {
      params.set("uso", "estudo");
      params.set("perfil", request.workload);
    } else {
      params.set("jogo", request.game);
      params.set("prioridade", request.priority);
    }
    params.set("orcamento", formatDecimalBudget(request.budgetCents));
  }
  const url = request ? `${pathname}?${params}` : pathname;
  window.history[mode]({ [historyKey]: submission?.attemptId }, "", url);
  return entryKey() ?? submission?.attemptId;
}

export function readGuidedEntry(
  memory: Map<string, GuidedSession>,
  now: number,
) {
  const params = new URLSearchParams(window.location.search);
  const answers = readGuidedAnswers(params);
  const key = entryKey();
  const session = key ? (memory.get(key) ?? readSession(key)) : undefined;
  pruneGuidedSessions(memory, now, key);
  if (session === expiredEntry) return { answers, expired: true };
  if (!session || !sameGuidedAnswers(session.submission.request, answers))
    return { answers };
  if (guidedSessionExpired(session, now)) {
    expireGuidedSession(memory, session);
    return { answers, expired: true };
  }
  return { answers, session };
}

export function alternativeSession(key: string, token: string, now: number) {
  const saved = readSession(key);
  if (!saved || saved === expiredEntry || guidedSessionExpired(saved, now))
    return;
  const { selection, demo, submission } = saved;
  if (
    !demo ||
    !selection ||
    selection.revisionToken !== token ||
    selection.needsReview ||
    selection.confirmation === "pending"
  )
    return;
  const { choices, confirmedTotalCents } = selection;
  return {
    ...demo,
    submission,
    choices,
    confirmedTotalCents,
    revisionToken: token,
  };
}
export function alternativeOrigin(token: string) {
  const key = entryKey();
  if (!key || !alternativeSession(key, token, Date.now()))
    throw new Error("Consulta indisponível");
  return {
    key,
    token,
    query: nativeEntryKey() ? undefined : window.location.search,
  };
}
function readSession(
  key: string,
): GuidedSession | typeof expiredEntry | undefined {
  try {
    const raw = window.sessionStorage.getItem(prefix + key);
    if (!raw) return undefined;
    if (raw === expiredEntry) return expiredEntry;
    const data: unknown = JSON.parse(raw);
    const parsed = sessionSchema.safeParse(data);
    if (!parsed.success || parsed.data.entryKey !== key) return undefined;
    return {
      ...parsed.data,
      selection: savedSelectionSchema.safeParse(parsed.data.selection).data,
      position: positionSchema.safeParse(parsed.data.position).data,
    };
  } catch {
    return undefined;
  }
}

export function guidedSessionExpired(session: GuidedSession, now: number) {
  const age = now - session.startedAt;
  return age < 0 || age >= guidedRecoveryMs;
}

export function saveGuidedSession(
  memory: Map<string, GuidedSession>,
  session: GuidedSession,
  now: number,
) {
  if (guidedSessionExpired(session, now)) return;
  memory.set(session.entryKey, session);
  try {
    window.sessionStorage.setItem(
      prefix + session.entryKey,
      JSON.stringify(session),
    );
  } catch {
    // A navegação na página continua com as tentativas em memória.
  }
}

export function forgetGuidedSession(
  memory: Map<string, GuidedSession>,
  session: GuidedSession,
) {
  memory.delete(session.entryKey);
  try {
    window.sessionStorage.removeItem(prefix + session.entryKey);
  } catch {
    // O armazenamento da aba pode estar indisponível.
  }
}

export function expireGuidedSession(
  memory: Map<string, GuidedSession>,
  session: GuidedSession,
) {
  memory.delete(session.entryKey);
  try {
    window.sessionStorage.setItem(prefix + session.entryKey, expiredEntry);
  } catch {
    // A jornada também funciona quando o armazenamento da aba está bloqueado.
  }
}

export function pruneGuidedSessions(
  memory: Map<string, GuidedSession>,
  now: number,
  preserveKey?: string,
) {
  for (const [key, session] of memory)
    if (key !== preserveKey && guidedSessionExpired(session, now))
      memory.delete(key);
  if (memory.size >= memoryLimit) {
    const oldest = memory.keys().find((key) => key !== preserveKey);
    if (oldest) memory.delete(oldest);
  }
  try {
    const storage = window.sessionStorage;
    let expiredCount = 0;
    function pruneEntry(storageKey: string | null) {
      if (!storageKey?.startsWith(prefix)) return;
      const key = storageKey.slice(prefix.length);
      if (key === preserveKey) return;
      const session = readSession(key);
      if (!session) {
        storage.removeItem(storageKey);
        return;
      }
      if (session !== expiredEntry && !guidedSessionExpired(session, now))
        return;
      if (++expiredCount > memoryLimit) storage.removeItem(storageKey);
      else if (session !== expiredEntry)
        storage.setItem(storageKey, expiredEntry);
    }
    for (let index = storage.length - 1; index >= 0; index--)
      pruneEntry(storage.key(index));
  } catch {
    // A limpeza em memória mantém a navegação disponível.
  }
}
