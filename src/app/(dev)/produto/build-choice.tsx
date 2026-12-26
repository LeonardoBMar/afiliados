"use client";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { BuildProductAction } from "@/features/build/build-product-action";
import { useBuildDemoEdits } from "@/features/build/development-build";
import { focusWithinViewport } from "@/lib/focus";
import { readPosition } from "@/lib/product-navigation";
import { recordSearchEvent } from "@/lib/search-metrics";
import { subscribeLocalData } from "@/lib/search-storage-keys";
import type { ComponentProps } from "react";

type BuildChoiceProps = Pick<
  ComponentProps<typeof BuildProductAction>,
  "id" | "name" | "kind" | "position"
> & {
  returnId?: string;
  options: { id: string; store: string; seller: string; price: string }[];
};
export function BuildChoice({ options, returnId, ...item }: BuildChoiceProps) {
  const guided = useSyncExternalStore(
    subscribeLocalData,
    () => {
      if (!returnId) return false;
      const saved = readPosition();
      return (
        saved?.returnId !== returnId ||
        new URL(saved.url, location.origin).searchParams.get("origem") ===
          "guiado"
      );
    },
    () => Boolean(returnId),
  );
  const [choice, setChoice] = useState(options[0]?.id);
  const edits = useBuildDemoEdits();
  const group = useRef<HTMLDivElement>(null);
  const added = edits?.ids.includes(item.id);
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLButtonElement && group.current?.contains(active))
      focusWithinViewport(active);
  }, [added]);
  if (guided || !edits || !item.position) return null;
  return (
    <div ref={group} className="grid min-w-0 gap-2">
      {!added && options.length > 1 && (
        <fieldset ref={restoreChoiceFocus} className="min-w-0">
          <legend className="text-label-lg">Oferta para a Minha Build</legend>
          {options.map((option) => (
            <label
              key={option.id}
              className="flex min-h-11 cursor-pointer scroll-mt-28 flex-wrap items-center gap-x-3 gap-y-1 border-b border-outline-variant py-3 text-label-md"
            >
              <input
                type="radio"
                name="build-offer"
                value={option.id}
                checked={choice === option.id}
                onChange={() => setChoice(option.id)}
                className="size-5 scroll-mt-28 accent-primary"
              />
              <span className="grid flex-1 basis-32">
                <span>{option.store}</span>
                <span className="text-on-surface-variant">{option.seller}</span>
              </span>
              <span className="ml-auto font-mono tabular-nums">
                {option.price}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <BuildProductAction
        {...item}
        offerId={choice}
        label="Adicionar à Minha Build"
        inlineNotice
        onApplied={() => recordSearchEvent("addition")}
      />
    </div>
  );
}

function restoreChoiceFocus(group: HTMLFieldSetElement | null) {
  if (!group) return;
  return () => {
    if (group.contains(document.activeElement)) {
      const button = group.parentElement?.querySelector<HTMLButtonElement>(
        "button[data-build-product]",
      );
      button?.focus({ preventScroll: true });
    }
  };
}
