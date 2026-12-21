"use client";
import {
  createContext,
  useContext,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { OfferParties } from "@/components/catalog/offer-parties";
import { Button } from "@/components/ui/button";
import { focusAndScroll } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { formatBrasiliaDateAtTime } from "@/lib/format-date";
import { useHydrated } from "@/lib/use-hydrated";
import { checkSearchOffer } from "./actions";
import { offerResponse } from "./result-schemas";
import { recordSearchEvent } from "./search-metrics";
import { useSearchDialog } from "./use-search-dialog";
import type { OfferResponse, ResultItem } from "./result-schemas";
import type { ReactNode } from "react";
type OfferButtonProps = { item: ResultItem };
type Row = OfferResponse["offers"][number];
type OfferPanelProps = { children: ReactNode; stores?: string[] };
type OfferLineProps = {
  row: Row;
  pending: boolean;
  choose: (row: Row) => void;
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
  if (!item.offerId || !show) return null;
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
  const { dialog, open, show, requestClose } = useSearchDialog();
  const [state, setState] = useState<State>();
  const [pending, start] = useTransition();
  const generation = useRef(0);
  function load(item: ResultItem, row?: Row, retry = false) {
    const token = ++generation.current;
    start(async () => {
      try {
        const result = await checkSearchOffer({
          modelId: item.id,
          stores,
          offerId: row?.offer.id,
          selection: row?.selection,
        });
        const response = offerResponse.parse(result);
        if (token !== generation.current) return;
        if (response.status === "confirmed") {
          if (!dialog.ref.current?.open) return;
          recordSearchEvent("exit");
        }
        setState({
          item,
          response,
          recovered: retry && response.status === "available",
        });
      } catch {
        if (token === generation.current) setState({ item, error: true });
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
        onClose={() => {
          generation.current++;
          dialog.onClose();
        }}
        aria-label={`Ofertas para ${state?.item.name ?? "produto"}`}
        className="fixed inset-0 m-auto max-h-dvh w-full max-w-lg overscroll-contain rounded-lg bg-surface-container-low p-4 text-on-surface"
      >
        {open && state && (
          <>
            <OfferHeader name={state.item.name} close={requestClose} />
            {state.error && (
              <RetryOffer
                pending={pending}
                retry={() => load(state.item, undefined, true)}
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
                choose={(choice) => load(state.item, choice)}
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
  retry,
}: {
  pending: boolean;
  retry: () => void;
}) {
  return (
    <>
      <p role="alert" tabIndex={-1} ref={revealMessage}>
        Não foi possível conferir as ofertas.
      </p>
      <Button
        aria-disabled={pending}
        onClick={() => {
          if (!pending) retry();
        }}
      >
        Tentar novamente
      </Button>
    </>
  );
}
function OfferHeader({ name, close }: { name: string; close: () => void }) {
  return (
    <>
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-title-lg wrap-anywhere">{name}</h2>
        <Button size="sm" tone="neutral" onClick={close}>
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
            <p tabIndex={-1} ref={revealMessage}>
              {message}
            </p>
          )}
    </div>
  );
}
function OfferLine({ row, pending, choose }: OfferLineProps) {
  const { offer } = row;
  const id = useId();
  return (
    <section className="grid gap-2 border-t border-outline-variant py-4 text-body-md wrap-anywhere">
      <h3 className="text-title-md">{offer.store}</h3>
      <OfferParties id={id} offer={offer} />
      <p className="font-mono text-mono-md">
        {formatBrlFromCents(offer.pixCents)} no PIX
      </p>
      <p>
        Conferida{" "}
        <time dateTime={offer.checkedAt}>
          {formatBrasiliaDateAtTime(offer.checkedAt)}
        </time>
      </p>
      <p id={`${id}-link`}>
        {offer.affiliate
          ? "Link de afiliado · Podemos receber comissão."
          : "Sem link de afiliado."}
      </p>
      <Button
        aria-describedby={`${id} ${id}-link`}
        aria-disabled={pending}
        aria-label={`Comprar na ${offer.store}`}
        onClick={() => {
          if (!pending) choose(row);
        }}
      >
        Comprar
      </Button>
    </section>
  );
}

function revealMessage(element: HTMLParagraphElement | null) {
  focusAndScroll(element, "center");
}
