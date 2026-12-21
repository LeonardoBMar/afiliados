"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBrlBudget, readBrlBudget } from "@/lib/brl-budget";
import { cycleFocusEdges } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { KeyboardEvent, RefObject } from "react";
import type { FormEvent } from "react";
type CustomBudgetProps = {
  budgetCents: number | undefined;
  selected: boolean;
  editing: boolean;
  onOpen: () => void;
  onClose: () => void;
  onApply: (cents: number) => void;
};
type BudgetEditorProps = {
  id: string;
  initialValue: number | undefined;
  onApply: (cents: number) => void;
  onClose: () => void;
};
export function CustomBudget({
  budgetCents,
  selected,
  editing,
  onOpen,
  onClose,
  onApply,
}: CustomBudgetProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialogId = useId();

  return (
    <>
      <Button
        ref={trigger}
        size="sm"
        tone={selected ? "primary" : "neutral"}
        aria-expanded={editing}
        aria-haspopup="dialog"
        aria-describedby={selected ? `${dialogId}-selection` : undefined}
        aria-controls={editing ? dialogId : undefined}
        onClick={editing ? onClose : onOpen}
      >
        Personalizar
      </Button>
      {selected && budgetCents !== undefined && (
        <p
          id={`${dialogId}-selection`}
          className="self-center text-body-md text-on-surface-variant"
        >
          Teto personalizado de {formatBrlFromCents(budgetCents)}
        </p>
      )}
      {editing && (
        <BudgetEditor
          id={dialogId}
          initialValue={budgetCents}
          onApply={onApply}
          onClose={() => {
            onClose();
            trigger.current?.focus();
          }}
        />
      )}
    </>
  );
}
function BudgetEditor({
  id,
  initialValue,
  onApply,
  onClose,
}: BudgetEditorProps) {
  const { dialog, input, cancel } = useBudgetDialog();
  const [draft, setDraft] = useState(() =>
    initialValue === undefined ? "" : formatBrlBudget(initialValue),
  );
  const [edited, setEdited] = useState(false);
  const cents = readBrlBudget(draft);

  function closeEditor() {
    dialog.current?.close();
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cents === undefined) {
      setEdited(true);
      input.current?.focus();
      return;
    }
    onApply(cents);
    closeEditor();
  }

  return (
    <dialog
      ref={dialog}
      id={id}
      data-showcase-budget
      aria-labelledby={`${id}-title`}
      className="fixed inset-0 m-auto max-h-dvh w-11/12 max-w-lg overflow-auto overscroll-contain rounded-lg border border-outline-variant bg-surface-container text-on-surface sm:static sm:m-0 sm:w-full sm:basis-full"
      onCancel={(event) => {
        event.preventDefault();
        closeEditor();
      }}
      onKeyDown={(event) =>
        keepFocusInDialog(event, input, cancel, closeEditor)
      }
    >
      <form onSubmit={submit} className="grid gap-gutter-md p-gutter-md">
        <h4 id={`${id}-title`} className="text-headline-md">
          Personalizar orçamento
        </h4>
        <Input
          ref={input}
          name="orcamento"
          label="Teto do orçamento em reais"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Ex. 4419,99"
          hint="O teto cobre somente as peças da torre."
          value={draft}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            setEdited(true);
          }}
          error={
            edited && cents === undefined
              ? "Informe um valor positivo com até duas casas decimais."
              : undefined
          }
        />
        <div className="flex flex-wrap gap-gutter-sm">
          <Button type="submit">Aplicar orçamento</Button>
          <Button ref={cancel} tone="neutral" onClick={closeEditor}>
            Cancelar
          </Button>
        </div>
      </form>
    </dialog>
  );
}
function useBudgetDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    const desktop = window.matchMedia("(min-width: 40rem)");

    function openEditor() {
      if (!panel) return;
      if (panel.open) panel.close();
      if (desktop.matches) panel.show();
      else panel.showModal();
      input.current?.focus();
    }

    openEditor();
    desktop.addEventListener("change", openEditor);
    return () => {
      desktop.removeEventListener("change", openEditor);
      panel.close();
    };
  }, []);

  return { dialog, input, cancel };
}
function keepFocusInDialog(
  event: KeyboardEvent<HTMLDialogElement>,
  input: RefObject<HTMLInputElement | null>,
  cancel: RefObject<HTMLButtonElement | null>,
  close: () => void,
) {
  if (event.key === "Escape") {
    event.preventDefault();
    close();
    return;
  }
  if (!event.currentTarget.matches(":modal")) return;
  cycleFocusEdges(event, input.current, cancel.current);
}
