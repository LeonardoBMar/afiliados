"use client";
import { createContext, useContext, useId, useState } from "react";
import { offerActivation } from "@/components/catalog/offer-activation";
import { OfferDisclosure } from "@/components/catalog/offer-disclosure";
import { OfferParties } from "@/components/catalog/offer-parties";
import { useOfferTransition } from "@/components/catalog/use-offer-transition";
import { Button } from "@/components/ui/button";
import { focusNotice } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { recordSearchEvent } from "@/lib/search-metrics";
import { useHydrated } from "@/lib/use-hydrated";
import { checkSearchOffer } from "./actions";
import { offerResponseSchema } from "./result-schemas";
import { useSearchDialog } from "./use-search-dialog";
import type { OfferResponse, ResultItem } from "./result-schemas";
import type { ReactNode } from "react";
type OfferButtonProps = { item: ResultItem };
type Row = OfferResponse["offers"][number];
type OfferPanelProps = { children: ReactNode; stores?: string[] };
type OfferHeaderProps = { name: string; onClose: () => void; titleId: string };
type OfferLineProps = {
  row: Row;
  pending: boolean;
  onChoose: (row: Row) => void;
};
type State = {
  item: ResultItem;
  response?: OfferResponse;
  recovered?: boolean;
  error?: boolean;
};
const OfferContext = createContext<
  ((item: ResultItem, button: HTMLButtonElement) => void) | null
>(null);
const feedback = {
  recovered: "Ofertas atualizadas.",
  available: "",
  unavailable: "Oferta indisponível. Confira as opções atuais.",
  changed:
    "As condições mudaram. Confira a nova oferta antes de escolher novamente.",
  confirmed: "Saída simulada. Nenhuma compra foi realizada.",
};
export function OfferButton({ item }: OfferButtonProps) {
  const show = useContext(OfferContext);
  const hydrated = useHydrated();
  if (item.kind === "desktop" || !item.offerId || !show) return null;
  const count = item.otherStoreCount ?? 0;
  const label = count
    ? `+ ${count} ${count === 1 ? "outra loja" : "outras lojas"}`
    : "Ver oferta";
  return (
    <Button
      tone="neutral"
      size="sm"
      disabled={!hydrated}
      className="mt-2 w-full scroll-mt-2 scroll-ml-32"
      aria-haspopup="dialog"
      aria-label={`${label} de ${item.name}`}
      onClick={(event) => show(item, event.currentTarget)}
    >
      {label}
    </Button>
  );
}
export function OfferPanel({ children, stores }: OfferPanelProps) {
  const [state, setState] = useState<State>();
  const { pending, run, invalidate } = useOfferTransition();
  const { dialog, open, show, isActive, requestClose, titleId } =
    useSearchDialog(invalidate);
  function load(item: ResultItem, row?: Row, retry = false) {
    run(async (isCurrent) => {
      try {
        const result = await checkSearchOffer({
          modelId: item.id,
          stores,
          offerId: row?.offer.id,
          selection: row?.selection,
        });
        if (!isCurrent() || !isActive()) return;
        const response = checkedOfferResponse(result, row);
        if (response.status === "confirmed") recordSearchEvent("exit");
        setState({
          item,
          response,
          recovered: retry && response.status === "available",
        });
      } catch {
        if (isCurrent() && isActive()) setState({ item, error: true });
      }
    });
  }
  function present(item: ResultItem, button: HTMLButtonElement) {
    show(button);
    setState({ item });
    load(item);
  }
  return (
    <OfferContext value={present}>
      {children}
      <dialog
        {...dialog}
        className="fixed inset-0 m-auto max-h-dvh w-full max-w-lg overscroll-contain rounded-lg bg-surface-container-low p-4 text-on-surface"
      >
        {open && state && (
          <>
            <OfferHeader
              titleId={titleId}
              name={state.item.name}
              onClose={requestClose}
            />
            {state.error && (
              <RetryOffer
                pending={pending}
                onRetry={() => load(state.item, undefined, true)}
              />
            )}
            <OfferFeedback
              status={state.recovered ? "recovered" : state.response?.status}
              pending={pending}
            />
            {state.response?.offers.map((row) => (
              <OfferLine
                row={row}
                key={row.offer.id}
                pending={pending}
                onChoose={(choice) => load(state.item, choice)}
              />
            ))}
          </>
        )}
      </dialog>
    </OfferContext>
  );
}
function RetryOffer({
  pending,
  onRetry,
}: {
  pending: boolean;
  onRetry: () => void;
}) {
  return (
    <>
      <p role="alert" tabIndex={-1} ref={focusNotice}>
        Não foi possível conferir as ofertas.
      </p>
      <Button
        aria-disabled={pending}
        {...offerActivation(pending ? undefined : onRetry)}
      >
        Tentar novamente
      </Button>
    </>
  );
}
function OfferHeader({ name, onClose, titleId }: OfferHeaderProps) {
  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-title-lg wrap-anywhere">
          <span className="sr-only">Ofertas para </span>
          {name}
        </h2>
        <Button size="sm" tone="neutral" onClick={onClose}>
          Fechar ofertas
        </Button>
      </header>
      <p className="py-2 text-body-sm">
        Simulação · Preços no PIX para uma unidade
      </p>
    </>
  );
}
function OfferFeedback({
  status,
  pending,
}: {
  status?: keyof typeof feedback;
  pending: boolean;
}) {
  const message = feedback[status ?? "available"];
  return (
    <div role="status" className="text-body-md">
      {pending
        ? "Conferindo ofertas…"
        : message && (
            <p tabIndex={-1} ref={focusNotice}>
              {message}
            </p>
          )}
    </div>
  );
}
function OfferLine({ row, pending, onChoose }: OfferLineProps) {
  const { offer } = row;
  const id = useId();
  return (
    <section className="grid gap-2 border-t border-outline-variant py-4 text-body-md wrap-anywhere">
      <h3 className="text-title-md">{offer.store}</h3>
      <OfferParties id={id} offer={offer} />
      <p className="font-mono text-mono-md">
        {formatBrlFromCents(offer.pixCents)} no PIX
      </p>
      <OfferDisclosure offer={offer} id={id} />{" "}
      <Button
        aria-describedby={`${id} ${id}-hora ${id}-link`}
        aria-disabled={pending}
        aria-label={`Comprar na ${offer.store}`}
        {...offerActivation(pending ? undefined : () => onChoose(row))}
      >
        Comprar
      </Button>
    </section>
  );
}

function checkedOfferResponse(result: unknown, choice?: Row) {
  const response = offerResponseSchema.parse(result);
  if (
    response.status === "confirmed" &&
    !response.offers.some(
      (row) =>
        row.offer.id === choice?.offer.id && row.selection === choice.selection,
    )
  )
    throw new Error("Confirmação sem a oferta escolhida");
  return response;
}
