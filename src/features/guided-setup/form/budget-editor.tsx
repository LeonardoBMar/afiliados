"use client";
import { focusAndScroll } from "@/lib/focus";
import { useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { BudgetSlider } from "./budget-slider";
import { Button } from "@/components/ui/button";
import { parseBrlBudget } from "@/lib/brl-budget";
import { formatBrlFromCents } from "@/lib/format-currency";

const shortcuts = [
  { cents: 300_000, label: "R$ 3 mil" },
  { cents: 400_000, label: "R$ 4 mil" },
  { cents: 500_000, label: "R$ 5 mil" },
];

const budgetErrors = {
  empty: "Informe quanto você pode gastar nas peças da torre.",
  nonpositive: "Informe um valor maior que zero.",
  format: "Use um valor em reais, como 4.500,50.",
  precision: "Use no máximo duas casas decimais.",
  limit: "O valor informado é alto demais.",
} satisfies Record<
  NonNullable<ReturnType<typeof parseBrlBudget>["error"]>,
  string
>;

function formatBudgetField(cents: number) {
  return formatBrlFromCents(cents).slice(2).trimStart();
}

export type BudgetEditorHandle = { edit: (suggestedCents?: number) => void };

function useBudgetEditor({
  ref,
  defaultCents,
  onBudgetChange,
  showError = false,
}: {
  ref?: Ref<BudgetEditorHandle>;
  defaultCents?: number;
  onBudgetChange?: (cents: number | undefined) => void;
  showError?: boolean;
}) {
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  const [draft, setDraft] = useState(() =>
    defaultCents === undefined ? "" : formatBudgetField(defaultCents),
  );
  const { cents, error } = parseBrlBudget(draft);
  const message =
    (showError || touched) && error ? budgetErrors[error] : undefined;
  const hasCurrencyPrefix = draft.trimStart().startsWith("R$");

  function applyBudget(value: number) {
    setDraft(formatBudgetField(value));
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

export function BudgetEditor(props: Parameters<typeof useBudgetEditor>[0]) {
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
        data-error={message ? true : undefined}
        className="min-h-9 text-body-sm text-on-surface-variant data-error:text-error-text @sm:min-h-4.5"
      >
        {message ?? "Considere só o valor das peças da torre."}
      </p>
      <BudgetSlider cents={cents} onAdjust={applyBudget} />
      <div className="flex flex-wrap gap-gutter-xs">
        {shortcuts.map((shortcut) => (
          <Button
            key={shortcut.cents}
            tone={cents === shortcut.cents ? "primary" : "neutral"}
            size="sm"
            className="aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-4"
            aria-pressed={cents === shortcut.cents}
            onClick={() => applyBudget(shortcut.cents)}
          >
            {shortcut.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
