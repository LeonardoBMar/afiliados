"use client";

import {
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { Button } from "@/components/ui/button";
import { parseBrlBudget } from "@/lib/brl-budget";
import { formatBrlFromCents } from "@/lib/format-currency";

const minimum = 250_000;
const maximum = 1_200_000;
const step = 10_000;
const middle = 600_000;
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

function scalePercentage(cents: number) {
  return `${((cents - minimum) / (maximum - minimum)) * 100}%`;
}

export type BudgetEditorHandle = { edit: (suggestedCents?: number) => void };

export function BudgetEditor({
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
      input.current?.focus({ preventScroll: true });
      input.current?.scrollIntoView?.({ block: "nearest" });
    },
  }));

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

function BudgetSlider({
  cents,
  onAdjust,
}: {
  cents: number | undefined;
  onAdjust: (cents: number) => void;
}) {
  const noteId = useId();
  const outsideScale =
    cents !== undefined && (cents < minimum || cents > maximum);
  const shownCents = outsideScale ? undefined : cents;
  const nativeCents =
    shownCents === undefined
      ? minimum
      : minimum + Math.round((shownCents - minimum) / step) * step;

  function adjustFromRange(event: { currentTarget: HTMLInputElement }) {
    onAdjust(event.currentTarget.valueAsNumber * 100);
  }

  function adjustWithKeyboard(event: KeyboardEvent<HTMLInputElement>) {
    const offset = ((shownCents ?? minimum) - minimum) / step;
    let next: number;

    switch (event.key) {
      case "Home":
        next = minimum;
        break;
      case "End":
        next = maximum;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next =
          shownCents === undefined
            ? minimum
            : Math.min(maximum, minimum + (Math.floor(offset) + 1) * step);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = Math.max(minimum, minimum + (Math.ceil(offset) - 1) * step);
        break;
      default:
        return;
    }

    event.preventDefault();
    onAdjust(next);
  }

  return (
    <div>
      <div className="relative flex h-11 items-center rounded-control px-2.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-info">
        {/* A escala nativa recebe o gesto. O trilho pode exibir valores entre passos. */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative h-2 w-full rounded-full border border-outline-control bg-surface-container-high"
        >
          {shownCents !== undefined && (
            <>
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-primary"
                style={{ width: scalePercentage(shownCents) }}
              />
              <span
                className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-outline-control bg-primary"
                style={{ left: scalePercentage(shownCents) }}
              />
            </>
          )}
        </div>
        <input
          type="range"
          aria-label="Barra de ajuste do orçamento"
          aria-valuetext={
            shownCents === undefined
              ? "Sem ajuste"
              : formatBrlFromCents(shownCents)
          }
          aria-describedby={outsideScale ? noteId : undefined}
          min={minimum / 100}
          max={maximum / 100}
          step={step / 100}
          value={nativeCents / 100}
          onChange={adjustFromRange}
          onClick={adjustFromRange}
          onPointerUp={(event) => {
            // Um toque no passo atual pode não emitir change nem click.
            if (event.pointerType === "touch") adjustFromRange(event);
          }}
          onKeyDown={adjustWithKeyboard}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 [&::-moz-range-thumb]:size-5 [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none"
        />
      </div>
      <div
        aria-hidden="true"
        className="relative mt-2 flex justify-between font-mono text-mono-xs text-on-surface-variant tabular-nums"
      >
        <span>R$ 2.500</span>
        <span
          className="absolute -translate-x-1/2"
          style={{ left: scalePercentage(middle) }}
        >
          R$ 6.000
        </span>
        <span>R$ 12.000</span>
      </div>
      <p
        id={noteId}
        role="status"
        className="mt-2 text-body-sm text-on-surface-variant empty:sr-only"
      >
        {outsideScale &&
          "Valor aceito. A barra ajusta apenas de R$ 2.500 a R$ 12.000."}
      </p>
    </div>
  );
}
