"use client";
import { useContext } from "react";
import { PersonalizationContext } from "../offers/guided-offers";
import { DesktopExit } from "./desktop-exit";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedDesktop } from "../schemas";
type DesktopActionProps = {
  context: ExitContext;
  desktop: GuidedDesktop;
  disabled: boolean;
  onReconsult: () => void;
};
export function DesktopAction({
  context,
  desktop,
  disabled,
  onReconsult,
}: DesktopActionProps) {
  return (
    <>
      {desktop.revisionToken && !disabled && (
        <DesktopExit
          key={desktop.revisionToken}
          desktop={desktop}
          context={context}
          onReconsult={onReconsult}
        />
      )}
      <DesktopPersonalization
        disabled={disabled}
        desktop={desktop}
        context={context}
      />
    </>
  );
}
function DesktopPersonalization({
  desktop,
  context,
  disabled,
}: Omit<DesktopActionProps, "onReconsult">) {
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
