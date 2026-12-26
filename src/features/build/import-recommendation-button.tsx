"use client";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { BuildPanelConfirmation } from "./build-panel-confirmation";
import { useBuildDemoEdits } from "./development-build";
import { importRecommendation } from "./recommendation-import";
import { editContext } from "./use-build-panel-editing";

type ImportProps = {
  disabled: boolean;
  read: Parameters<typeof importRecommendation>[2];
};
type Preview = Extract<
  Awaited<ReturnType<typeof importRecommendation>>,
  { status: "confirmation" }
>;
export function ImportRecommendationButton(props: ImportProps) {
  const { trigger, dialog, submit, close, pending, error, preview, blocked } =
    useRecommendationImport(props);
  return (
    <>
      <Button
        ref={trigger}
        disabled={blocked}
        aria-disabled={pending}
        onClick={submit}
      >
        Personalizar na Bancada
      </Button>
      {pending && !preview && <p role="status">Conferindo a recomendação…</p>}
      {error && <p role="alert">{error}</p>}
      {preview && (
        <dialog
          ref={dialog}
          aria-label="Personalizar na Bancada"
          onKeyDown={cycleDialogFocus}
          onCancel={(event) => {
            event.preventDefault();
            if (!pending) close();
          }}
          className="fixed inset-0 m-auto max-h-dvh w-full max-w-md overflow-auto rounded-lg bg-surface-container p-5 text-on-surface"
        >
          <BuildPanelConfirmation
            request={preview}
            busy={pending}
            onDecide={(decision) =>
              decision === "confirm" ? submit() : close()
            }
          />
        </dialog>
      )}
    </>
  );
}
function useRecommendationImport({ disabled, read }: ImportProps) {
  const router = useRouter();
  const edits = useBuildDemoEdits();
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview>();
  const [error, setError] = useState("");
  const { run, pending } = useOfferTransition();
  useLayoutEffect(() => {
    if (!preview) return;
    const node = dialog.current;
    node?.showModal();
    return () => node?.close();
  }, [preview]);
  function close() {
    dialog.current?.close();
    setPreview(undefined);
    trigger.current?.focus({ preventScroll: true });
  }
  async function readCurrent(base: Parameters<ImportProps["read"]>[0]) {
    const data = await read(base);
    if (trigger.current?.isConnected && !trigger.current.disabled) return data;
  }
  function submit() {
    if (disabled || edits?.busy) return;
    const store = edits?.getStore();
    if (!edits || !store) {
      setError("Minha Build indisponível. Tente novamente.");
      return;
    }
    run(async () => {
      setError("");
      const { clock, modelFor } = editContext(edits.getStore);
      try {
        const result = preview
          ? await preview.decide("confirm")
          : await importRecommendation(store, { clock, modelFor }, readCurrent);
        if (result.status === "confirmation" && "labels" in result) {
          setPreview(result);
          return;
        }
        close();
        if (result.status === "applied")
          edits.record(result, { type: "import" });
        if (result.status === "applied" || result.status === "unchanged") {
          router.push("/bancada");
          return;
        }
        setError(
          result.status === "unavailable"
            ? "Não foi possível reconferir a recomendação. Consulte novamente."
            : "A montagem ou as condições mudaram, ou a gravação falhou. Revise e tente novamente.",
        );
      } catch {
        close();
        setError("Não foi possível importar a configuração. Tente novamente.");
      }
    });
  }
  return {
    trigger,
    dialog,
    submit,
    close,
    pending,
    error,
    preview,
    blocked: disabled || edits?.busy,
  };
}
