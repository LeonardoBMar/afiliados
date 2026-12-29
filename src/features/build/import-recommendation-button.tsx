"use client";
import { useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
import { useBuildDemoEdits } from "./development-build";
import { importRecommendation } from "./recommendation-import";
import { editContext } from "./use-build-panel-editing";

type ImportProps = {
  desktop?: boolean;
  productPath?: string;
  disabled: boolean;
  onCancel?: () => void;
  onImported?: (differenceCents?: number) => void;
  exchange?: { label: string; valid: () => boolean; complete: () => void };
  read: Parameters<typeof importRecommendation>[2];
};
type Preview = Extract<
  Awaited<ReturnType<typeof importRecommendation>>,
  { status: "confirmation" }
>;
type ImportResult = Awaited<
  ReturnType<typeof importRecommendation> | ReturnType<Preview["decide"]>
>;
export function ImportRecommendationButton(props: ImportProps) {
  const titleId = useId();
  const router = useRouter();
  function complete(preview?: Preview) {
    props.onImported?.(preview?.impact.exchange?.differenceCents);
    if (props.exchange) props.exchange.complete();
    else router.push("/bancada");
  }
  const { trigger, dialog, submit, close, pending, error, preview, blocked } =
    useRecommendationImport(props, complete);
  function cancel() {
    if (pending) return;
    close();
    props.onCancel?.();
  }
  return (
    <>
      <Button
        ref={trigger}
        disabled={blocked}
        aria-disabled={pending}
        onClick={submit}
      >
        {props.exchange?.label ??
          (props.desktop ? "Personalizar na Bancada" : "Personalizar meu PC")}
      </Button>
      {pending && !preview && <p role="status">Conferindo a configuração…</p>}
      {error && <p role="alert">{error}</p>}
      {preview && (
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          onKeyDown={cycleDialogFocus}
          onCancel={(event) => {
            event.preventDefault();
            cancel();
          }}
          className="fixed inset-0 m-auto max-h-dvh w-full max-w-md overflow-auto rounded-lg bg-surface-container p-5 text-on-surface"
        >
          <BuildPanelConfirmation
            titleId={titleId}
            request={preview}
            busy={pending}
            onDecide={(decision) =>
              decision === "confirm" ? submit() : cancel()
            }
          />
        </dialog>
      )}
    </>
  );
}
function useRecommendationImport(
  { disabled, read, exchange, productPath }: ImportProps,
  complete: (preview?: Preview) => void,
) {
  const edits = useBuildDemoEdits();
  const trigger = useRef<HTMLButtonElement>(null);

  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const writing = useRef(false);
  const blocked = disabled || edits?.busy;
  const { dialog, close } = useImportDialog(preview, () => {
    setPreview(undefined);
    trigger.current?.focus({ preventScroll: true });
  });
  const path = productPath ?? (exchange ? "/busca" : "/modo-guiado");
  function active() {
    const button = trigger.current;
    if (!button?.isConnected || button.disabled) return false;
    return window.location.pathname === path;
  }
  function finish(result: ImportResult) {
    if (!active()) return;
    if (result.status === "confirmation" && "labels" in result) {
      setPreview(result);
      return;
    }
    close();
    if (result.status === "applied") edits?.record(result, { type: "import" });
    if (result.status === "applied" || result.status === "unchanged") {
      complete(preview);
      return;
    }
    setError(
      result.status === "unavailable"
        ? "Não foi possível reconferir a configuração. Consulte novamente."
        : "A montagem ou as condições mudaram, ou a gravação falhou. Revise e tente novamente.",
    );
  }
  async function submit() {
    if (writing.current || blocked) return;
    const store = edits?.getStore();
    if (!edits || !store) {
      setError("Minha Build indisponível. Tente novamente.");
      return;
    }
    writing.current = true;
    setPending(true);
    setError("");
    function valid() {
      return active() && (!exchange || exchange.valid());
    }
    const { clock, modelFor } = editContext(edits.getStore);
    try {
      const result = preview
        ? await preview.decide("confirm")
        : await importRecommendation(store, { clock, modelFor }, read, valid);
      finish(result);
    } catch {
      if (active()) {
        close();
        setError("Não foi possível importar a configuração. Tente novamente.");
      }
    } finally {
      writing.current = false;
      setPending(false);
    }
  }
  return {
    trigger,
    dialog,
    submit,
    close,
    pending,
    error,
    preview,
    blocked,
  };
}
function useImportDialog(preview: Preview | undefined, onClose: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!preview) return;
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, [preview]);
  function close() {
    if (!dialog.current?.open) return;
    dialog.current.close();
    onClose();
  }
  return { dialog, close };
}
