"use client";
import { useId, useImperativeHandle, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  brlBudgetErrors,
  brlBudgetShortcuts,
  formatGroupedBrlBudget,
  parseBrlBudget,
} from "@/lib/brl-budget";
import { focusAndScroll } from "@/lib/focus";
import { BudgetSlider } from "./budget-slider";
import type { Ref } from "react";
const budgetErrors = {
  ...brlBudgetErrors,
  empty: "Informe quanto você pode gastar nas peças da torre.",
};
export type BudgetEditorHandle = { edit: (suggestedCents?: number) => void };
type BudgetEditorProps = {
  ref?: Ref<BudgetEditorHandle>;
  defaultCents?: number;
  onBudgetChange?: (cents: number | undefined) => void;
  showError?: boolean;
};
export function BudgetEditor(props: BudgetEditorProps) {
  const {
    errorId,
    input,
    setTouched,
    draft,
    setDraft,
    cents,
    message,
    hasCurrencyPrefix,
    applyBudget,
    onBudgetChange,
  } = useBudgetEditor(props);
  return (
    <div className="@container grid gap-gutter-sm">
      <label className="relative block min-w-0 scroll-mt-28">
        <span className="sr-only">Teto do orçamento em reais</span>
        {!hasCurrencyPrefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-body-md text-on-surface-variant"
          >
            R$
          </span>
        )}
        <input
          ref={input}
          name="orcamento"
          aria-invalid={message ? true : undefined}
          aria-describedby={errorId}
          inputMode="decimal"
          autoComplete="off"
          placeholder="Digite o valor"
          value={draft}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setTouched(false);
            setDraft(value);
            onBudgetChange?.(parseBrlBudget(value).cents);
          }}
          onBlur={() => {
            setTouched(true);
            if (cents !== undefined) applyBudget(cents);
          }}
          className={`min-h-12 w-full min-w-0 scroll-mt-28 rounded-control border border-outline-control bg-surface py-2 pr-3 text-right font-mono text-headline-md text-on-surface tabular-nums placeholder:text-body-md placeholder:text-on-surface-variant hover:border-on-surface aria-invalid:border-error-text md:text-mono-lg ${hasCurrencyPrefix ? "pl-3" : "pl-11"}`}
        />
      </label>
      {/* A validação no blur não deve deslocar a barra ou os atalhos durante um clique. */}
      <p
        id={errorId}
        data-error={Boolean(message) || undefined}
        className="min-h-9 text-body-sm text-on-surface-variant data-error:text-error-text @sm:min-h-4.5"
      >
        {message ?? "Considere só o valor das peças da torre."}
      </p>
      <BudgetSlider cents={cents} onAdjust={applyBudget} />
      <div className="flex flex-wrap gap-gutter-xs">
        {brlBudgetShortcuts.map((shortcut) => (
          <Button
            key={shortcut.cents}
            tone={cents === shortcut.cents ? "primary" : "neutral"}
            size="sm"
            className="aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-4"
            aria-pressed={cents === shortcut.cents}
            onClick={() => applyBudget(shortcut.cents)}
          >
            {shortcut.shortLabel}
          </Button>
        ))}
      </div>
    </div>
  );
}
function useBudgetEditor({
  ref,
  defaultCents,
  onBudgetChange,
  showError = false,
}: BudgetEditorProps) {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  const [draft, setDraft] = useState(() =>
    defaultCents === undefined ? "" : formatGroupedBrlBudget(defaultCents),
  );
  const { cents, error } = parseBrlBudget(draft);
  const message =
    (showError || touched) && error ? budgetErrors[error] : undefined;
  const hasCurrencyPrefix = draft.trimStart().startsWith("R$");

  function applyBudget(value: number) {
    setDraft(formatGroupedBrlBudget(value));
    onBudgetChange?.(value);
  }

  useImperativeHandle(ref, () => ({
    edit(suggestedCents) {
      if (suggestedCents !== undefined) applyBudget(suggestedCents);
      focusAndScroll(input.current, "nearest");
    },
  }));

  return {
    errorId,
    input,
    setTouched,
    draft,
    setDraft,
    cents,
    message,
    hasCurrencyPrefix,
    applyBudget,
    onBudgetChange,
  };
}
