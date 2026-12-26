"use client";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/use-hydrated";
import { useBuildDemoEdits } from "./development-build";
import { exclusive, slotFor } from "./operations";
import type { BuildItem } from "./schemas";
import type { BuildPosition } from "./use-build-panel-editing";
import type { PartAssessment } from "@/features/catalog/part-assessment";
type BuildProductActionProps = {
  assessment?: PartAssessment;
  checking?: boolean;
  onApplied?: () => void;
  id: string;
  name: string;
  kind: BuildItem["kind"];
  position: BuildPosition;
  offerId?: string;
  inlineNotice?: boolean;
  label?: string;
};
export function BuildProductAction({
  onApplied,
  assessment,
  checking,
  id,
  name,
  kind,
  position,
  offerId,
  label,
  inlineNotice,
}: BuildProductActionProps) {
  const hydrated = useHydrated();
  const edits = useBuildDemoEdits();
  if (!edits || !position) return null;
  const { text, accessible } = productLabel(name, label);
  const added = edits.ids.includes(id);
  const busy =
    edits.busy ||
    (!added &&
      (checking || waitingForPosition(edits.snapshot.prices.status, position)));
  return (
    <>
      <Button
        disabled={!hydrated}
        data-build-product={id}
        className="w-full scroll-ml-32 [article_&]:mt-2 [article_&]:scroll-mt-28"
        tone={added ? "neutral" : "primary"}
        aria-disabled={busy}
        aria-label={added ? `Adicionado: ${name}` : accessible}
        onClick={(event) => {
          if (busy || event.detail > 1) return;
          const origin = event.currentTarget;
          if (added) edits.open(origin, id);
          else
            edits.add(
              { modelId: id, kind, mode: "buy", quantity: 1, offerId },
              origin,
              { position, onApplied, assessment },
            );
        }}
      >
        {added ? "Adicionado" : text}
      </Button>
      {inlineNotice && <ProductNotice id={id} />}
    </>
  );
}

function ProductNotice({ id }: { id: string }) {
  const edits = useBuildDemoEdits();
  if (!edits || edits.noticeId !== id) return null;
  return edits.cardNotice;
}

function productLabel(name: string, label?: string) {
  return {
    text: label ?? "+ Minha Build",
    accessible: label ?? `+ Minha Build: ${name}`,
  };
}
function waitingForPosition(
  status: string,
  position: NonNullable<BuildPosition>,
) {
  // Apenas uma posição exclusiva precisa das demais posições antes de decidir uma troca.
  return status === "loading" && exclusive(slotFor(position));
}
