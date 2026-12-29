"use client";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { focusAndScroll, focusNotice } from "@/lib/focus";
import { formatBrlFromCents } from "@/lib/format-currency";
import { DesktopAction } from "./desktop-action";
import type { ExitContext } from "../offers/use-guided-exit";
import type { GuidedChoice, GuidedConsultationResult } from "../schemas";
import type { PurchaseModality } from "@/features/recommendations/modality-schemas";
export type ModalityPanelProps = {
  result: GuidedConsultationResult;
  displayed?: PurchaseModality;
  onDisplay?: (mode: PurchaseModality) => void;
  readyOnly?: boolean;
  profile: string;
  shouldFocus: boolean;
  offersDisabled: boolean;
  onEdit: () => void;
  onReconsult: () => void;
  onRecover: () => void;
  onEditBudget: (suggestedCents?: number) => void;
};
type ChoiceProps = ModalityPanelProps & { choice: GuidedChoice };
type DesktopResultProps = ChoiceProps & {
  exitContext?: ExitContext;
  notice?: string;
  onStop: (message: string) => void;
};
export function focusHeading(heading: HTMLHeadingElement | null) {
  focusAndScroll(heading, "start", heading?.closest("section") ?? heading);
}

export function ChoiceNotice({
  choice,
  offersDisabled,
  onDisplay,
}: Pick<ChoiceProps, "choice" | "offersDisabled" | "onDisplay">) {
  const pc = choice.desktop;
  if (pc.status === "recommended")
    return (
      <>
        {choice.requiresUserChoiceForAlternative &&
          choice.preference === "parts" && (
            <p>Você pediu peças separadas. Para mudar, escolha o PC montado.</p>
          )}
        {choice.primaryReason === "desktop-requires-internal-installation" && (
          <p>O PC montado exige instalação interna.</p>
        )}
        {choice.primaryReason === "desktop-has-limitations" && (
          <p>O PC montado ainda precisa de preparação.</p>
        )}
        <Button
          disabled={offersDisabled}
          tone="neutral"
          onClick={() => onDisplay?.("desktop")}
        >
          Ver PC montado
        </Button>
      </>
    );
  if (pc.status === "error")
    return (
      <p role="status">
        Falha ao consultar PCs montados. A disponibilidade ainda não foi
        confirmada.
      </p>
    );
  if (pc.status === "over-budget")
    return (
      <p className="text-body-sm">
        PC montado acima do teto por {formatBrlFromCents(pc.missingCents)}.
      </p>
    );
  return (
    <p className="text-body-sm">
      PC montado indisponível para estas preferências.
    </p>
  );
}

export function DesktopResult(props: DesktopResultProps) {
  const {
    choice,
    offersDisabled,
    result,
    profile,
    shouldFocus,
    onDisplay,
    onEdit,
    onReconsult,
    onRecover,
  } = props;
  const pc = choice.desktop;
  const title = useId();
  const recommended = pc.status === "recommended" && !props.notice;
  return (
    <section aria-labelledby={title} className="min-w-0 scroll-mt-28">
      <Card className="max-sm:p-gutter-md">
        <CardBody className="grid gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-label-md text-on-surface-variant">{profile}</p>
            <Button tone="neutral" onClick={onEdit}>
              Editar respostas
            </Button>
          </div>
          <h2
            id={title}
            data-guided-focus="resultado"
            ref={shouldFocus ? focusHeading : undefined}
            tabIndex={-1}
            className="rounded-control text-headline-md"
          >
            {recommended ? "PC montado recomendado" : "Consulta de PC montado"}
          </h2>
          {props.notice ? (
            <p role="alert" tabIndex={-1} ref={focusNotice}>
              {props.notice} Escolha novamente antes de sair.
            </p>
          ) : (
            <DesktopDetails
              choice={choice}
              readyOnly={props.readyOnly}
              onEditBudget={props.onEditBudget}
              offersDisabled={offersDisabled}
            />
          )}
          {recommended && props.exitContext && (
            <DesktopAction
              onStop={props.onStop}
              context={props.exitContext}
              disabled={offersDisabled}
              desktop={pc.desktop}
            />
          )}
          {result.status === "recommended" ? (
            <Button
              tone="neutral"
              disabled={offersDisabled}
              onClick={() => onDisplay?.("parts")}
            >
              Ver peças separadas
            </Button>
          ) : (
            <p className="text-body-sm">{partsNotice(result)}</p>
          )}
          {!recommended && (
            <Button
              disabled={offersDisabled}
              tone="neutral"
              onClick={pc.status === "error" ? onRecover : onReconsult}
            >
              Consultar novamente
            </Button>
          )}
        </CardBody>
      </Card>
    </section>
  );
}

function DesktopDetails({
  choice,
  readyOnly,
  onEditBudget,
  offersDisabled,
}: Pick<
  ChoiceProps,
  "choice" | "readyOnly" | "onEditBudget" | "offersDisabled"
>) {
  const pc = choice.desktop;
  if (pc.status === "error")
    return (
      <p role="alert">Falha ao consultar PCs montados. Tente novamente.</p>
    );
  if (pc.status === "unavailable")
    return (
      <p>
        {readyOnly
          ? "Não encontramos PC pronto para usar neste perfil."
          : "PC montado indisponível para este perfil."}
      </p>
    );
  if (pc.status === "over-budget")
    return (
      <>
        <p>
          PC montado acima do teto. Faltam {formatBrlFromCents(pc.missingCents)}{" "}
          para o menor valor de {formatBrlFromCents(pc.minimumCents)}.
        </p>
        <Button
          disabled={offersDisabled}
          onClick={() => onEditBudget(pc.minimumCents)}
        >
          Ajustar orçamento
        </Button>
      </>
    );
  const {
    name,
    revision,
    pixCents,
    readyToUse,
    requiresInternalInstallation,
    rationale,
    offer,
  } = pc.desktop;
  return (
    <>
      <div>
        <h3 className="text-title-lg">{name}</h3>
        <p className="text-body-sm text-on-surface-variant">
          Revisão {revision} · {offer.seller}
        </p>
      </div>
      <p className="font-mono text-headline-md text-primary">
        {formatBrlFromCents(pixCents)} no PIX
      </p>
      <p className="text-label-md">
        {readyToUse ? "Pronto para usar" : "Requer preparação"}
      </p>
      {requiresInternalInstallation && (
        <p role="status" className="text-body-sm">
          Montagem parcial. Instalar:{" "}
          {pc.desktop.pendingInstallations
            ?.map((role) => fullCategoryLabels[role])
            .join(", ")}
          .
        </p>
      )}
      <p>{rationale}</p>
      <p className="text-body-sm text-on-surface-variant">
        Preço simulado do conjunto, sem frete. Confira os periféricos incluídos
        na oferta.
      </p>
    </>
  );
}

function partsNotice(result: GuidedConsultationResult) {
  if (result.status === "error")
    return "Falha ao consultar as peças. A disponibilidade ainda não foi confirmada.";
  if (result.status === "over-budget")
    return `Peças acima do teto por ${formatBrlFromCents(result.missingCents)}.`;
  return "Peças indisponíveis para este perfil.";
}
