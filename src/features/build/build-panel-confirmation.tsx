"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { profileLabel } from "@/features/catalog/profile-labels";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { BuildConfirmationRequest } from "./use-build-panel-editing";
type ConfirmationDetails = Pick<
  BuildConfirmationRequest,
  | "operation"
  | "build"
  | "proposedBuild"
  | "previous"
  | "proposed"
  | "impact"
  | "count"
  | "unavailable"
  | "labels"
>;
type BuildPanelConfirmationProps = {
  request: ConfirmationDetails;
  titleId?: string;
  refreshing?: boolean;
  busy: boolean;
  onDecide: (decision: "confirm" | "cancel") => void;
};
export function BuildPanelConfirmation({
  request,
  titleId,
  refreshing,
  busy,
  onDecide,
}: BuildPanelConfirmationProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const { count, impact, operation } = request;
  const clearing = operation === "clear";
  const [heading, action] = confirmationText(request);
  useEffect(() => {
    title.current?.focus();
  }, [request]);

  return (
    <section
      className="space-y-gutter-sm"
      aria-label="Confirmação da alteração"
    >
      <h3 id={titleId} ref={title} tabIndex={-1} className="text-title-md">
        {heading}
      </h3>
      {impact.desktop && <DesktopPreview desktop={impact.desktop} />}
      {impact.exchange && <ExchangeSummary exchange={impact.exchange} />}
      {clearing ? (
        <p>
          Remover {count} {count === 1 ? "modelo" : "modelos"} da Minha Build.
        </p>
      ) : (
        <ChangeDetails request={request} />
      )}
      {request.unavailable && (
        <p role="alert">
          {request.unavailable} Cancele e tente novamente para reconferir.
        </p>
      )}
      {refreshing ? (
        <p role="status">Atualizando a montagem…</p>
      ) : (
        <ImpactDetails request={request} />
      )}
      <div className="flex flex-wrap gap-gutter-xs">
        <Button
          tone="neutral"
          disabled={busy}
          onClick={() => onDecide("cancel")}
        >
          Cancelar
        </Button>
        <Button
          tone={clearing ? "danger" : "primary"}
          disabled={busy}
          aria-disabled={refreshing || busy}
          onClick={() => {
            if (!refreshing) onDecide("confirm");
          }}
        >
          {action}
        </Button>
      </div>
    </section>
  );
}
function DesktopPreview({
  desktop,
}: {
  desktop: NonNullable<ConfirmationDetails["impact"]["desktop"]>;
}) {
  return (
    <div className="grid gap-2 text-body-sm wrap-anywhere">
      <p>
        {desktop.name} · Revisão {desktop.revision} · PC montado{" "}
        {desktop.priceCents === undefined
          ? "sem preço atual"
          : formatBrlFromCents(desktop.priceCents)}
      </p>
      <p>
        Você passa a montar por peças. O preço do conjunto e os serviços da loja
        não são transferidos. A confirmação altera a Minha Build e não realiza
        uma compra.
      </p>
      <ul className="grid gap-2">
        {desktop.items.map((item) => (
          <li key={item.modelId}>
            {item.quantity} × {item.name}
            {item.unitsPerKit && ` · kit com ${item.unitsPerKit} unidades`}
            {item.included.length > 0 &&
              ` · inclui ${item.included.join(", ")}`}{" "}
            · {partPrice(item)}
          </li>
        ))}
      </ul>
    </div>
  );
}
function ExchangeSummary({
  exchange,
}: {
  exchange: NonNullable<ConfirmationDetails["impact"]["exchange"]>;
}) {
  const { from, to, previousCents, nextCents } = exchange;
  return (
    <div className="space-y-gutter-xs">
      {from && (
        <p>
          Na recomendação · {from} ·{" "}
          {previousCents === undefined
            ? "Preço pendente"
            : formatBrlFromCents(previousCents)}
        </p>
      )}
      <p>
        Nova peça · {to} ·{" "}
        {nextCents === undefined
          ? "Preço pendente"
          : formatBrlFromCents(nextCents)}
      </p>
      {exchange.retained && <p>Escolha da Minha Build preservada.</p>}
      {exchange.differenceCents !== undefined && (
        <p>
          Diferença da peça no PIX:{" "}
          {formatBrlFromCents(exchange.differenceCents)}
        </p>
      )}
      {!!exchange.uncertainties?.length && (
        <details>
          <summary className="cursor-pointer text-info">
            Requisitos a conferir ({exchange.uncertainties.length})
          </summary>
          <ul>
            {exchange.uncertainties.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      )}
      <p>
        Confira os requisitos na Bancada. A ausência de conflitos não garante
        compatibilidade.
      </p>
    </div>
  );
}
function ChangeDetails({ request }: { request: ConfirmationDetails }) {
  const { operation, proposedBuild } = request;
  if (operation === "budget") {
    const budget = proposedBuild.budgetCents;
    return (
      <p>
        {budget === undefined
          ? "Remover o teto do PC?"
          : `Definir o teto em ${formatBrlFromCents(budget)}?`}
      </p>
    );
  }
  if (operation !== "restore" && operation !== "import")
    return <p>{describeChange(request)}</p>;
  return <CompositionDetails request={request} />;
}
function CompositionDetails({ request }: { request: ConfirmationDetails }) {
  const { build, proposedBuild, labels, operation, impact } = request;
  function differences(
    before: typeof build,
    after: typeof build,
    retained = false,
  ) {
    return before.items
      .filter(
        (row) =>
          row.kind === "component" &&
          retained ===
            after.items.some(
              (other) =>
                row.modelId === other.modelId &&
                row.quantity === other.quantity &&
                row.mode === other.mode &&
                (operation !== "import" ||
                  row.mode === "reuse" ||
                  (other.mode === "buy" && row.offerId === other.offerId)),
            ),
      )
      .map((row) => {
        const name = modelLabel(labels, row.modelId);
        return `${row.quantity} × ${name}${row.mode === "reuse" ? " (Já possuo)" : ""}`;
      })
      .join(", ");
  }
  const removed = differences(build, proposedBuild);
  const added = differences(proposedBuild, build);
  const kept = differences(build, proposedBuild, true);
  function preferences({ profile, budgetCents }: typeof build) {
    return [
      profile ? profileLabel(profile) : "Sem perfil",
      budgetCents === undefined ? "sem teto" : formatBrlFromCents(budgetCents),
    ].join(" · ");
  }
  return (
    <>
      {operation === "import" && (
        <>
          {impact.quoteChange && (
            <p>
              O preço da recomendação mudou de{" "}
              {formatBrlFromCents(impact.quoteChange.previousCents)} para{" "}
              {formatBrlFromCents(impact.quoteChange.currentCents)}. A Bancada
              recalcula o PC com as ofertas disponíveis.
            </p>
          )}
          <p>Atual · {preferences(build)}</p>
          <p>Recomendação · {preferences(proposedBuild)}</p>
          {kept && <p>Permanecem na montagem · {kept}</p>}
        </>
      )}
      {removed && <p>Saem da montagem · {removed}</p>}
      {!impact.desktop && added && <p>Entram na montagem · {added}</p>}
      {!added && !removed && (
        <p>As peças e quantidades permanecem as mesmas.</p>
      )}
      {operation === "import" ? (
        <RetainedExtras request={request} />
      ) : (
        <p>Periféricos e acessórios serão preservados.</p>
      )}
    </>
  );
}
function RetainedExtras({ request }: { request: ConfirmationDetails }) {
  const { build, labels, impact } = request;
  return (["peripheral", "accessory"] as const).map((kind) => {
    const names = build.items
      .filter((item) => item.kind === kind)
      .map((item) => `${item.quantity} × ${modelLabel(labels, item.modelId)}`);
    if (!names.length) return null;
    const total =
      kind === "peripheral" ? impact.peripherals : impact.accessories;
    return (
      <p key={kind}>
        {kind === "peripheral" ? "Periféricos mantidos" : "Acessórios mantidos"}{" "}
        · {names.join(", ")} · {total && formatBrlFromCents(total.knownCents)}
        {total?.status !== "total" && " (preços pendentes)"}
      </p>
    );
  });
}
function ConfirmationCosts({ request }: { request: ConfirmationDetails }) {
  const { impact, operation } = request;
  const { pc, totalCents, subtotalCents } = impact;
  const separate = operation === "import" && pc;
  const combined = !separate || impact.peripherals || impact.accessories;
  return (
    <>
      {separate && (
        <p>
          {pc.status === "subtotal" ? "Subtotal do PC" : "PC"} ·{" "}
          {formatBrlFromCents(pc.knownCents)}
        </p>
      )}
      {combined && totalCents !== undefined && (
        <p>Total estimado: {formatBrlFromCents(totalCents)}</p>
      )}
      {combined && subtotalCents !== undefined && (
        <p>Subtotal conhecido: {formatBrlFromCents(subtotalCents)}</p>
      )}
    </>
  );
}
function ImpactDetails({ request }: { request: ConfirmationDetails }) {
  const { impact } = request;
  return (
    <>
      <ConfirmationCosts request={request} />
      {impact.differenceCents !== undefined && (
        <p>
          {impact.exchange || impact.desktop
            ? "Variação sobre a Minha Build"
            : "Diferença estimada"}
          : {formatBrlFromCents(impact.differenceCents)}
        </p>
      )}
      {impact.balanceCents !== undefined && (
        <p>
          {impact.pc?.status === "subtotal" ? "Saldo parcial" : "Saldo"} em
          relação ao teto do PC: {formatBrlFromCents(impact.balanceCents)}
        </p>
      )}
      {!!impact.pc?.pending && (
        <p>{pendingLabel(impact.pc.pending, Boolean(impact.desktop))}</p>
      )}
      {impact.compatibility === "conflict" && (
        <p>{impact.conflicts.join(" · ")}</p>
      )}
    </>
  );
}
function confirmationText({ operation, impact, build }: ConfirmationDetails) {
  const replacing = build.items.some((item) => item.kind === "component");
  if (operation === "import") return importConfirmation(impact, replacing);
  switch (operation) {
    case "clear":
      return ["Limpar a montagem?", "Confirmar limpeza"];
    case "restore":
      return ["Restaurar configuração recomendada?", "Confirmar restauração"];
    case "budget":
      return ["Alterar o teto do PC?", "Confirmar teto"];
    case "quantity":
      return ["Alterar a quantidade?", "Confirmar quantidade"];
    default:
      return ["Confirmar alteração?", "Confirmar alteração"];
  }
}
function describeChange({
  operation,
  previous,
  proposed,
  labels,
}: ConfirmationDetails) {
  function name(id: string) {
    return modelLabel(labels, id);
  }
  function describe(item: NonNullable<ConfirmationDetails["proposed"]>) {
    return item.quantity > 1
      ? `${item.quantity} × ${name(item.modelId)}`
      : name(item.modelId);
  }
  if (operation === "mode" && proposed)
    return proposed.mode === "reuse"
      ? `Marcar ${describe(proposed)} como Já possuo?`
      : `Voltar a comprar ${describe(proposed)}?`;
  if (previous && proposed) {
    if (previous.modelId === proposed.modelId)
      return `${name(previous.modelId)} · Quantidade de ${previous.quantity} para ${proposed.quantity}.`;
    return `Trocar ${describe(previous)} por ${describe(proposed)}?`;
  }
  if (previous) return `Remover ${name(previous.modelId)}?`;
  if (proposed) return `Adicionar ${describe(proposed)}?`;
}
function modelLabel(labels: ConfirmationDetails["labels"], id: string) {
  return (
    labels?.find((model) => model.id === id)?.name ?? "Modelo sem identificação"
  );
}

function partPrice(
  item: NonNullable<ConfirmationDetails["impact"]["desktop"]>["items"][number],
) {
  if (item.reused) return "Já possuo";
  return item.priceCents === undefined
    ? "Preço pendente"
    : formatBrlFromCents(item.priceCents);
}

function pendingLabel(count: number, desktop: boolean) {
  if (!desktop) return `Preços pendentes no PC · ${count}`;
  return count === 1 ? "1 pendência de preço" : `${count} pendências de preço`;
}
function importConfirmation(
  impact: ConfirmationDetails["impact"],
  replacing: boolean,
) {
  if (impact.exchange) {
    const action = impact.exchange.from
      ? "Confirmar troca"
      : "Confirmar adição";
    return [`${action}?`, replacing ? "Substituir configuração" : action];
  }
  return [
    impact.desktop ? "Personalizar na Bancada?" : "Personalizar meu PC?",
    replacing ? "Substituir configuração" : "Confirmar importação",
  ];
}
