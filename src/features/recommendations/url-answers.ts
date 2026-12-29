import {
  defaultGamingProfile,
  gameSchema,
  prioritySchema,
  studyWorkProfileSchema,
  usageProfileSchema,
} from "@/features/catalog/schemas";
import { formatDecimalBudget, readDecimalBudget } from "@/lib/brl-budget";
import type { PurchasePreference } from "./modality-schemas";
import type {
  GamingGuidedRequest,
  GuidedRequest,
} from "@/features/catalog/schemas";

export const purchaseParameter = {
  compare: "comparar",
  desktop: "montado",
  parts: "pecas",
} as const satisfies Record<PurchasePreference, string>;

export type GuidedAnswers = Partial<
  Pick<GamingGuidedRequest, "game" | "priority" | "budgetCents"> & {
    purpose: GuidedRequest["purpose"];
    preference: PurchasePreference;
    readyOnly: boolean;
    workload: Extract<GuidedRequest, { purpose: "study-work" }>["workload"];
  }
>;

export function readGuidedAnswers(params: URLSearchParams): GuidedAnswers {
  const value = singleValue(params, "modalidade");
  const preference = (
    Object.keys(purchaseParameter) as PurchasePreference[]
  ).find((key) => purchaseParameter[key] === value);
  return {
    ...readProfileAnswers(params),
    ...(preference && { preference }),
    ...(preference === "desktop" &&
      singleValue(params, "pronto") === "1" && { readyOnly: true }),
  };
}

function readProfileAnswers(params: URLSearchParams): GuidedAnswers {
  const budgetCents = readDecimalBudget(singleValue(params, "orcamento"));
  const budget = budgetCents === undefined ? {} : { budgetCents };
  if (params.has("uso") || params.has("perfil")) {
    if (
      singleValue(params, "uso") !== "estudo" ||
      params.has("jogo") ||
      params.has("prioridade")
    )
      return budget;
    const workload = studyWorkProfileSchema.shape.workload.safeParse(
      singleValue(params, "perfil"),
    );
    return {
      purpose: "study-work",
      ...(workload.success && { workload: workload.data }),
      ...budget,
    };
  }
  const game = gameSchema.safeParse(singleValue(params, "jogo")).data;
  const priority = prioritySchema.safeParse(
    singleValue(params, "prioridade"),
  ).data;
  return { ...budget, ...(game && { game }), ...(priority && { priority }) };
}

export function desktopContext(pathname: string, params: URLSearchParams) {
  if (pathname !== "/" && pathname !== "/modo-guiado") return;
  const { budgetCents, ...answers } = readProfileAnswers(params);
  return { budgetCents, profile: publicProfile(pathname, answers) };
}

function publicProfile(pathname: string, answers: GuidedAnswers) {
  if (pathname === "/") {
    if (!answers.game && !answers.priority) return;
    return usageProfileSchema.safeParse({ ...defaultGamingProfile, ...answers })
      .data;
  }
  return usageProfileSchema.safeParse(
    answers.purpose === "study-work"
      ? answers
      : { ...answers, resolution: defaultGamingProfile.resolution },
  ).data;
}

function singleValue(params: URLSearchParams, name: string) {
  const values = params.getAll(name);
  return values.length === 1 ? values[0] : undefined;
}

export function guidedParams(
  request: GuidedRequest & Pick<GuidedAnswers, "preference" | "readyOnly">,
) {
  const params = new URLSearchParams();

  if (request.purpose === "study-work") {
    params.set("uso", "estudo");
    params.set("perfil", request.workload);
  } else {
    params.set("jogo", request.game);
    params.set("prioridade", request.priority);
  }
  params.set("orcamento", formatDecimalBudget(request.budgetCents));
  if (request.preference)
    params.set("modalidade", purchaseParameter[request.preference]);
  if (request.readyOnly) params.set("pronto", "1");
  return params;
}

export function samePurchase(request: GuidedAnswers, answers: GuidedAnswers) {
  return (
    (request.preference ?? "compare") === (answers.preference ?? "compare") &&
    Boolean(request.readyOnly) === Boolean(answers.readyOnly)
  );
}
