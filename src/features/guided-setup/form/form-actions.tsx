"use client";
import { Button } from "@/components/ui/button";
import type { useGuidedActions } from "./use-guided-actions";
type Actions = ReturnType<typeof useGuidedActions>;
type GuidedFormControlsProps = Omit<Actions, "submit" | "discard"> & {
  onDiscard: Actions["discard"];
};
export function GuidedFormControls({
  editing,
  expired,
  submitButton,
  hydrated,
  state,
  onDiscard,
  secondary,
  wait,
}: GuidedFormControlsProps) {
  return (
    <div className="grid gap-gutter-sm">
      {expired && (
        <p role="status" className="text-body-sm text-on-surface-variant">
          Sua consulta anterior expirou. Mantivemos suas respostas para você
          encontrar uma configuração atualizada.
        </p>
      )}
      <Button
        ref={submitButton}
        disabled={!hydrated}
        type="submit"
        size="lg"
        aria-disabled={state.stillConfirmed || undefined}
      >
        {state.submitLabel}
      </Button>
      <div className="flex flex-wrap gap-x-gutter-sm">
        {editing && (
          <Button tone="neutral" onClick={() => onDiscard(editing)}>
            Descartar alterações
          </Button>
        )}
        <Button tone="neutral" {...secondary} />
      </div>
      <p role="status" className="sr-only">
        {wait === "initial" &&
          "Procurando uma configuração para suas escolhas."}
      </p>
      <p className="text-body-sm text-success empty:sr-only">
        {state.announced && "Respostas confirmadas."}
      </p>
    </div>
  );
}
