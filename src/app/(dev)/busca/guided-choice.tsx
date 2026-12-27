"use client";
import { ImportRecommendationButton } from "@/features/build/import-recommendation-button";
import { alternativeSession } from "@/features/guided-setup/session/guided-session";
import { useSelectionSession } from "@/features/search/selection-gate";
import { recordSearchEvent } from "@/lib/search-metrics";
import { readExchange } from "../modo-guiado/actions";
import type { Choice } from "@/features/build/part-selection";
type GuidedChoiceProps = { candidate?: Choice; checking: boolean };
export function GuidedChoice({ candidate, checking }: GuidedChoiceProps) {
  const session = useSelectionSession();
  const guided = session?.entry.guided;
  if (!guided || !session || !candidate) return null;
  const { target, id } = candidate;
  const { key, token } = guided;
  return (
    <ImportRecommendationButton
      disabled={checking}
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
