"use client";
import { createContext, useContext, useId } from "react";
import { offerActivation } from "@/components/catalog/offer-activation";
import { Button } from "@/components/ui/button";
import { GuidedParts } from "../result/guided-parts";
import { partsRequest } from "../schemas";
import { selectedOffer } from "./offer-selection";
import { OfferTotals } from "./offer-totals";
import { PartOffers } from "./part-offers";
import {
  focusAndReveal,
  isApproval,
  useOfferHeading,
  useOffers,
} from "./use-offers";
import type { Props } from "./use-offers";
import type { DesktopImportReference } from "@/features/catalog/recommendation-reference";
import type { ReactNode } from "react";
type OfferActionsProps = {
  sectionId: string;
  visible: boolean;
  action: ReactNode;
  onShow: () => void;
};
type SelectionProps = {
  configuration: Props["configuration"];
  context: NonNullable<Props["exitContext"]>;
  choices: ReturnType<typeof useOffers>["state"]["choices"];
  total: number;
};
export type PersonalizationProps = {
  reference:
    ReturnType<typeof recommendationReference> | DesktopImportReference;
  context: SelectionProps["context"];
  disabled: boolean;
};
export const PersonalizationContext = createContext<
  ((props: PersonalizationProps) => ReactNode) | null
>(null);
export function GuidedOffers(props: Props) {
  const model = useOffers(props);
  const action = usePersonalization(props, model);
  const { visible, expanded, choices } = model.state;
  const { dispatch, frozen, pending, items, exitFor } = model;
  const { disabled: editing, budgetCents } = props;
  const sectionId = useId();
  const noticeId = useId();
  const heading = useOfferHeading();
  const totals = useOfferHeading();
  const reviewTotal = { total: model.selectedTotal, onReview: totals.reveal };

  return (
    <>
      <GuidedParts
        configuration={props.configuration}
        budgetCents={budgetCents}
        disabled={model.exitDisabled}
      />
      <OfferActions
        sectionId={sectionId}
        visible={visible}
        action={action}
        onShow={() => heading.updateAndReveal(() => dispatch({ type: "show" }))}
      />
      <section id={sectionId} aria-labelledby={heading.id} hidden={!visible}>
        {visible && (
          <div className="grid gap-gutter-md border-t border-outline-variant pt-gutter-md wrap-anywhere">
            <h2
              {...heading.props}
              className="scroll-mt-28 rounded-control text-title-lg [@media(max-height:300px)]:scroll-mt-21"
            >
              Ofertas das peças
            </h2>
            <p id={noticeId} className="text-body-sm text-on-surface-variant">
              Podemos receber comissão por compras realizadas através de alguns
              links. Isso não influencia nossa recomendação nem a ordem das
              ofertas.
            </p>
            {editing && (
              <p className="text-body-sm">
                As ofertas correspondem às respostas confirmadas acima. Atualize
                a recomendação para escolher lojas para as novas respostas.
              </p>
            )}
            <ExitFeedback model={model} />
            <OfferTotals
              model={model}
              totals={totals}
              budgetCents={budgetCents}
            />
            <div className="grid gap-gutter-sm">
              {items.map((part) => (
                <PartOffers
                  key={part.id}
                  part={part}
                  expanded={expanded.includes(part.id)}
                  onExpand={() => dispatch({ type: "toggle", id: part.id })}
                  selection={selectedOffer(part, choices)}
                  noticeId={noticeId}
                  disabled={frozen}
                  leave={exitFor(part.id)}
                  onChoose={(offer) =>
                    dispatch({ type: "choose", items, part, offer })
                  }
                  review={
                    pending && choices.has(part.id) ? reviewTotal : undefined
                  }
                />
              ))}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
function OfferActions({
  sectionId,
  visible,
  action,
  onShow,
}: OfferActionsProps) {
  return (
    <div className="flex flex-wrap gap-gutter-sm">
      <Button
        tone="neutral"
        data-guided-focus="ofertas"
        aria-controls={sectionId}
        aria-expanded={visible}
        onClick={onShow}
      >
        Ver ofertas das peças
      </Button>
      {action}
    </div>
  );
}
function ExitFeedback({ model }: { model: ReturnType<typeof useOffers> }) {
  const { notice, checking, leave, retryDisabled } = model;
  const changeId = useId();
  const detailsId = useId();
  if (checking)
    return (
      <p key="checking" role="status">
        Conferindo as ofertas da torre inteira…
      </p>
    );
  if (!notice) return null;
  if (isApproval(notice))
    return (
      <p role="status">
        {notice.kind === "opened"
          ? `Saída simulada para ${notice.store} em nova aba.`
          : "Condições conferidas. Acione a oferta para sair em nova aba."}
      </p>
    );
  const needsReview = notice.kind === "review";
  return (
    <div
      key={notice.kind}
      className="grid gap-gutter-sm rounded-md border border-outline p-gutter-sm"
    >
      <div
        role="region"
        aria-labelledby={changeId}
        className="grid gap-gutter-xs"
      >
        <h3
          data-guided-change
          id={changeId}
          aria-describedby={detailsId}
          ref={focusAndReveal}
          tabIndex={-1}
          className="scroll-mt-28 rounded-control text-title-md [@media(max-height:300px)]:scroll-mt-21"
        >
          {needsReview ? notice.title : "Saída interrompida"}
        </h3>
        <div id={detailsId} className="grid gap-gutter-xs">
          {needsReview ? (
            <>
              {notice.details.map((detail) => (
                <p key={detail}>{detail}</p>
              ))}
              <p>
                Confira as peças e as lojas. Confirme sua escolha para liberar
                uma nova conferência.
              </p>
            </>
          ) : (
            <p>
              {notice.popupBlocked
                ? "Permita a abertura de uma nova aba e confira novamente."
                : "Não conseguimos conferir a torre. Os preços anteriores são apenas referências. Confira novamente antes de sair."}
            </p>
          )}
        </div>
      </div>
      {notice.kind === "failed" && (
        <Button
          {...offerActivation(() => leave(notice.target, true))}
          disabled={retryDisabled}
        >
          Conferir novamente
        </Button>
      )}
    </div>
  );
}
function usePersonalization(
  { configuration, exitContext }: Props,
  model: ReturnType<typeof useOffers>,
) {
  const render = useContext(PersonalizationContext);
  if (!exitContext || !render) return;
  const reference = recommendationReference({
    configuration,
    context: exitContext,
    choices: model.state.choices,
    total: model.selectedTotal,
  });
  return render({
    reference,
    context: exitContext,
    disabled: model.exitDisabled,
  });
}
function recommendationReference({
  configuration,
  context,
  choices,
  total,
}: SelectionProps) {
  const { budgetCents, ...profile } = partsRequest(context.submission.request);
  return {
    origin: { id: configuration.id, revision: configuration.revision },
    profile,
    budgetCents,
    confirmedTotalCents: total,
    items: configuration.items.map((part) => ({
      modelId: part.id,
      quantity: part.quantity,
      role: part.role,
      included: part.included,
      unitsPerKit: part.unitsPerKit,
      offerId: selectedOffer(part, choices).id,
    })),
  };
}
