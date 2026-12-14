import { Card } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import type { Showcase } from "./schemas";

export function ShowcaseResults({
  result,
}: {
  result: Showcase | null | undefined;
}) {
  if (result === undefined)
    return (
      <p className="min-h-38 text-on-surface-variant">
        Atualizando configurações…
      </p>
    );
  if (result === null)
    return <p>Não foi possível carregar as configurações.</p>;

  if (result.status === "over-budget")
    return (
      <div className="grid gap-2">
        <p className="text-headline-md">Orçamento insuficiente</p>
        <p className="text-on-surface-variant">
          O menor total disponível é {formatBrlFromCents(result.minimumCents)}.
          Faltam {formatBrlFromCents(result.missingCents)} no seu orçamento.
        </p>
      </div>
    );
  if (result.status === "empty")
    return <p>Nenhuma configuração publicada para explorar.</p>;
  if (result.status === "unavailable")
    return <p>Nenhuma torre completa disponível para este perfil agora.</p>;

  return (
    <ul className="grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3">
      {result.cards.map(({ id, label, name, totalCents }) => (
        <li key={id}>
          <Card className="h-full">
            <div className="grid gap-1">
              <p className="text-label-md text-on-surface-variant">{label}</p>
              <h3 className="text-title-lg">{name}</h3>
            </div>
            <div className="grid gap-1">
              <p className="text-right font-mono text-mono-lg tabular-nums">
                {formatBrlFromCents(totalCents)}
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Total das peças no PIX, sem frete, montagem ou sistema
                operacional.
              </p>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
