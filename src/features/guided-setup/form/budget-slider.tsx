"use client";
import { useId } from "react";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { KeyboardEvent } from "react";
const minimum = 250_000;
const maximum = 1_200_000;
const step = 10_000;
const middle = 600_000;
type BudgetSliderProps = {
  cents: number | undefined;
  onAdjust: (cents: number) => void;
};
export function BudgetSlider({ cents, onAdjust }: BudgetSliderProps) {
  function adjustFromRange(event: { currentTarget: HTMLInputElement }) {
    return onAdjust(event.currentTarget.valueAsNumber * 100);
  }
  const noteId = useId();
  const { nativeCents, outsideScale, shownCents } = sliderValues(cents);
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
          onKeyDown={(event) => adjustWithKeyboard(event, shownCents, onAdjust)}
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
function scalePercentage(cents: number) {
  return `${((cents - minimum) / (maximum - minimum)) * 100}%`;
}
function sliderValues(cents: number | undefined) {
  const outsideScale =
    cents !== undefined && (cents < minimum || cents > maximum);
  const shownCents = outsideScale ? undefined : cents;
  const nativeCents =
    shownCents === undefined
      ? minimum
      : minimum + Math.round((shownCents - minimum) / step) * step;

  return { nativeCents, outsideScale, shownCents };
}
function adjustWithKeyboard(
  event: KeyboardEvent<HTMLInputElement>,
  shownCents: number | undefined,
  onAdjust: (cents: number) => void,
) {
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
