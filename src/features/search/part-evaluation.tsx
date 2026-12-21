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
export const EvaluationContext = createContext<Selection | null>(null);
type PartEvaluationProps = { item: ResultItem };
export function PartEvaluation({ item }: PartEvaluationProps) {
  const selection = useContext(EvaluationContext);
  if (!selection || item.kind !== "component") return null;
  const evaluation = selection.assess(item.id);
  return (
    <div className="space-y-1 p-2 text-label-sm">
      <strong>{labels[evaluation.status]}</strong>
      <p className="text-on-surface-variant">
        Simulação · {evaluation.evidence}
      </p>
      {selection.action?.(item)}
    </div>
  );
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
