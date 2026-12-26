"use client";
import { createContext, useContext } from "react";
import type { ResultItem } from "./result-schemas";
import type { PartAssessment } from "@/features/catalog/part-assessment";
import type { ReactNode } from "react";

const labels = {
  compatible: "Compatível",
  attention: "Atenção",
  conflict: "Incompatível",
  unknown: "Não verificado",
};
type Selection = {
  assess: (id: string) => PartAssessment;
  action?: (item: ResultItem) => ReactNode;
};
export const BuildActionContext = createContext<{
  action: (item: ResultItem, placement: "card" | "table") => ReactNode;
  notice: ReactNode;
} | null>(null);
export const EvaluationContext = createContext<Selection | null>(null);
type PartEvaluationProps = { item: ResultItem };
export function PartEvaluation({ item }: PartEvaluationProps) {
  const selection = useEvaluation();
  const build = useBuildAction();
  const evaluation =
    item.kind === "component" ? selection?.assess(item.id) : undefined;
  if (build)
    return (
      <>
        {build.action(item, "card")}
        {item.kind === "component" && (
          <div className="min-h-9 p-2 text-label-sm text-on-surface-variant">
            {evaluation ? (
              <details>
                <summary className="cursor-pointer text-on-surface">
                  {labels[evaluation.status]} · Simulação
                </summary>
                {evaluation.evidence}
              </details>
            ) : (
              "Compatibilidade sem referência"
            )}
          </div>
        )}
      </>
    );
  const action = selection?.action?.(item);
  if (!evaluation) return action;
  return (
    <div className="space-y-1 p-2 text-label-sm">
      <strong>{labels[evaluation.status]}</strong>
      <p className="text-on-surface-variant">
        Simulação · {evaluation.evidence}
      </p>
      {action}
    </div>
  );
}
export function useBuildAction() {
  return useContext(BuildActionContext);
}
export function useEvaluation() {
  return useContext(EvaluationContext);
}
export function comparisonLabels(
  items: ResultItem[],
  selection: Selection | null,
) {
  return items.map((item) => {
    const status =
      selection && item.kind === "component"
        ? selection.assess(item.id).status
        : "unknown";
    return status === "unknown" ? "Não verificada" : labels[status];
  });
}
