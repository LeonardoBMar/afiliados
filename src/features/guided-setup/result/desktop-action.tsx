"use client";
import { useContext } from "react";
import { PersonalizationContext } from "../offers/guided-offers";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedChoice } from "../schemas";
type DesktopActionProps = {
  context: ExitContext;
  desktop: Extract<
    GuidedChoice["desktop"],
    { status: "recommended" }
  >["desktop"];
  disabled: boolean;
};
export function DesktopAction({
  context,
  desktop,
  disabled,
}: DesktopActionProps) {
  const render = useContext(PersonalizationContext);
  if (!render) return null;
  const { id, revision, profile, compositionKind } = desktop;
  if (compositionKind !== "exact")
    return (
      <p>
        {compositionKind === "variable"
          ? "Os modelos podem variar. Uma alternativa por peças é outra configuração."
          : "Composição incompleta. Só uma alternativa revisada pode ser personalizada."}
      </p>
    );
  return render({
    context,
    disabled,
    reference: {
      origin: { kind: "desktop", id, revision },
      offerId: desktop.offer.id,
      profile,
      budgetCents: context.submission.request.budgetCents,
    },
  });
}
