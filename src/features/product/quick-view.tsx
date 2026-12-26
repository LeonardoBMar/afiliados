"use client";
import { X } from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { cycleDialogFocus } from "@/lib/focus";
import { productUrl } from "@/lib/product-navigation";
import { useDialogBackdrop } from "@/lib/use-dialog-backdrop";
import { readProductPreview } from "./actions";
import { Gallery } from "./gallery";
import { Offers } from "./offers";
import { ProductSpecifications } from "./specifications";
import type { ReactNode } from "react";

type ProductQuickViewProps = {
  modelId: string;
  onClose: () => void;
  children?: ReactNode;
};

export function ProductQuickView({
  modelId,
  onClose,
  children,
}: ProductQuickViewProps) {
  const title = useId();
  const close = useRef<HTMLButtonElement>(null);
  const [attempt, setAttempt] = useState(0);
  function retry() {
    close.current?.focus({ preventScroll: true });
    setAttempt((previous) => previous + 1);
  }
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useDialogBackdrop(() => ref.current?.close());
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={title}
      className="fixed inset-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-none bg-surface text-on-surface md:max-w-lg"
      closedby="any"
      {...backdrop}
      onKeyDown={cycleDialogFocus}
      onClose={(event) => {
        if (event.target === event.currentTarget && !event.currentTarget.open)
          onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-2">
          <span id={title} className="text-title-md">
            Visão rápida
          </span>
          <Button
            ref={close}
            tone="neutral"
            aria-label="Fechar visão rápida"
            onClick={() => ref.current?.close()}
          >
            <X aria-hidden="true" size={18} />
          </Button>
        </header>
        <div className="grid content-start gap-5 overflow-y-auto overscroll-contain p-4 wrap-anywhere">
          <p className="font-mono text-mono-sm text-on-surface-variant">
            Catálogo simulado
          </p>
          {children}
          <Preview
            key={JSON.stringify([modelId, attempt])}
            modelId={modelId}
            onRetry={retry}
          />
        </div>
      </div>
    </dialog>
  );
}

function Preview({
  modelId,
  onRetry,
}: {
  modelId: string;
  onRetry: () => void;
}) {
  const [content, setContent] =
    useState<Awaited<ReturnType<typeof readProductPreview>>>();
  useEffect(() => {
    let cancelled = false;
    async function load() {
      await Promise.resolve();
      if (cancelled) return;
      const result = await readProductPreview(modelId).catch(() => ({
        status: "failed" as const,
      }));
      if (!cancelled) setContent(result);
    }
    startTransition(load);
    return () => {
      cancelled = true;
    };
  }, [modelId]);
  if (content === undefined) return <p role="status">Carregando produto…</p>;
  if (content.status === "failed")
    return (
      <div className="grid gap-3">
        <p role="alert">Não foi possível consultar o produto.</p>
        <Button onClick={onRetry}>Tentar novamente</Button>
      </div>
    );
  if (content.status === "unavailable")
    return <p role="alert">Produto indisponível.</p>;
  const { model, images } = content.product;
  return (
    <>
      <h2 className="text-headline-md text-balance">{model.name}</h2>
      <div className="mx-auto w-full max-w-xs">
        <Gallery images={images} name={model.name} />
      </div>
      <ProductSpecifications model={model} />
      <Offers product={content.product} />
      <Link
        href={productUrl(model.id)}
        prefetch={false}
        className="inline-flex min-h-11 items-center text-label-lg text-primary underline"
      >
        Ver detalhes completos
      </Link>
    </>
  );
}
