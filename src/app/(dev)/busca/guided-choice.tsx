"use client";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { modelSchema } from "@/features/catalog/schemas";
import { recordMetric } from "@/features/guided-setup/metrics/metrics-client";
import { alternativeSession } from "@/features/guided-setup/session/guided-session";
import {
  SelectionGate,
  useSelectionSession,
} from "@/features/search/selection-gate";
import { recordSearchEvent } from "@/lib/search-metrics";
import { readExchange } from "../modo-guiado/actions";
import type { Choice } from "@/features/build/part-selection";
import type { ComponentProps } from "react";
type GuidedChoiceProps = { candidate?: Choice; checking: boolean };
export function SearchSelection(props: ComponentProps<typeof SelectionGate>) {
  return <SelectionGate {...props} onCancelGuided={cancelGuidedSelection} />;
}
export function GuidedChoice({ candidate, checking }: GuidedChoiceProps) {
  const session = useSelectionSession();
  const guided = session?.entry.guided;
  if (!guided || !session || !candidate) return null;
  const { target, id } = candidate;
  const { key, token } = guided;
  return (
    <ImportRecommendationButton
      disabled={checking}
      onCancel={() => cancelGuidedSelection(guided)}
      onImported={(difference) => {
        const saved = alternativeSession(key, token, Date.now());
        const role = modelSchema.shape.role.safeParse(candidate.role).data;
        if (!saved || !role) return;
        recordMetric(saved.scope, {
          type: "customized",
          attemptId: saved.submission.attemptId,
          role,
          cost: costChange(difference),
        });
      }}
      exchange={{
        label: target ? "Trocar peça" : "Adicionar peça",
        valid: () =>
          session.valid() && !!alternativeSession(key, token, Date.now()),
        complete: () => {
          recordSearchEvent(target ? "replacement" : "addition");
          session.finish(undefined, id);
        },
      }}
      read={(base) =>
        readExchange(
          alternativeSession(key, token, Date.now()),
          base,
          candidate,
        )
      }
    />
  );
}

function costChange(difference?: number) {
  if (difference === undefined) return;
  if (difference === 0) return "equal";
  return difference > 0 ? "higher" : "lower";
}
function cancelGuidedSelection({ key, token }: { key: string; token: string }) {
  const saved = alternativeSession(key, token, Date.now());
  if (saved)
    recordMetric(saved.scope, {
      type: "cancelled",
      attemptId: saved.submission.attemptId,
    });
}
