import {
  CircleAlert,
  CircleDollarSign,
  PackageOpen,
  RotateCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBrlFromCents } from "@/lib/format-currency";
import { ShowcaseSkeleton } from "./showcase-skeleton";
import { TowerCard } from "./tower-card";
import type { Showcase } from "./schemas";
import type { ReactNode } from "react";
type ShowcaseResultsProps = {
  result: Showcase | null | undefined;
  simulation: boolean;
  onRetry: () => void;
  onChangeBudget: () => void;
  onViewGames: () => void;
};
const towerGridClasses = {
  single: "grid max-w-lg gap-gutter-lg",
  pair: "grid max-w-4xl gap-gutter-lg sm:grid-cols-2",
  full: "grid gap-gutter-lg sm:grid-cols-2 lg:grid-cols-3",
};
// Os tamanhos descontam margens, intervalos da grade e o preenchimento do card.
const towerImageSizes = {
  single: "(max-width: 543px) calc(100vw - 82px), 462px",
  pair: "(max-width: 639px) calc(100vw - 82px), (max-width: 959px) calc(50vw - 94px), 386px",
  full: "(max-width: 639px) calc(100vw - 82px), (max-width: 1023px) calc(50vw - 94px), (max-width: 1279px) calc(33.34vw - 87px), 340px",
} satisfies Record<keyof typeof towerGridClasses, string>;
type ShowcaseCardsProps = {
  result: Extract<Showcase, { status: "available" }>;
  simulation: boolean;
};
type ShowcaseFeedbackProps = {
  title: string;
  description: ReactNode;
  icon: ReactNode;
  children?: ReactNode;
};
export function ShowcaseResults({
  result,
  simulation,
  onRetry,
  onChangeBudget,
  onViewGames,
}: ShowcaseResultsProps) {
  if (result === undefined) return <ShowcaseSkeleton />;
  if (result === null)
    return (
      <ShowcaseFeedback
        title="Falha temporária na vitrine"
        icon={<CircleAlert aria-hidden="true" />}
        description="Não foi possível carregar as configurações."
      >
        {simulation && (
          <Button onClick={onRetry}>
            <RotateCw size={16} aria-hidden="true" />
            Tentar novamente
          </Button>
        )}
      </ShowcaseFeedback>
    );

  if (result.status === "over-budget")
    return (
      <ShowcaseFeedback
        title="Orçamento insuficiente"
        icon={<CircleDollarSign aria-hidden="true" />}
        description={
          <>
            O menor total das peças no PIX é{" "}
            {formatBrlFromCents(result.minimumCents)}. Faltam{" "}
            {formatBrlFromCents(result.missingCents)} no seu orçamento.
          </>
        }
      >
        <Button onClick={onChangeBudget}>Alterar orçamento</Button>
        <Button tone="neutral" onClick={onViewGames}>
          Ver outros jogos
        </Button>
      </ShowcaseFeedback>
    );
  if (result.status === "empty")
    return (
      <ShowcaseFeedback
        title="Vitrine em preparação"
        description="Nenhuma configuração publicada para explorar."
        icon={<PackageOpen aria-hidden="true" />}
      />
    );
  if (result.status === "unavailable")
    return (
      <ShowcaseFeedback
        title="Configurações indisponíveis"
        description="Nenhuma torre completa disponível para este perfil agora."
        icon={<PackageOpen aria-hidden="true" />}
      >
        <Button tone="neutral" onClick={onViewGames}>
          Ver outros jogos
        </Button>
      </ShowcaseFeedback>
    );

  return <ShowcaseCards result={result} simulation={simulation} />;
}
export function ShowcaseCards({ result, simulation }: ShowcaseCardsProps) {
  const multipleLayout = result.cards.length === 2 ? "pair" : "full";
  const layout = result.cards.length === 1 ? "single" : multipleLayout;
  return (
    <>
      <p className="sr-only" role="status">
        {result.cards.length === 1
          ? "Uma configuração disponível."
          : `${result.cards.length} configurações disponíveis.`}
      </p>
      <ul className={towerGridClasses[layout]}>
        {result.cards.map((tower) => (
          <li key={tower.id}>
            <TowerCard
              imageSizes={towerImageSizes[layout]}
              tower={tower}
              simulation={simulation}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
function ShowcaseFeedback({
  title,
  description,
  icon,
  children,
}: ShowcaseFeedbackProps) {
  return (
    <Card className="min-h-60 justify-center">
      <div className="flex flex-col gap-gutter-md sm:flex-row">
        <span className="grid size-11 shrink-0 place-items-center rounded-control bg-surface-container-high text-on-surface-variant">
          {icon}
        </span>
        <div className="grid gap-gutter-md">
          <div role="status" className="grid gap-1">
            <h3 className="text-title-lg">{title}</h3>
            <p className="text-body-md text-on-surface-variant">
              {description}
            </p>
          </div>
          {children && (
            <div className="flex flex-wrap gap-gutter-sm">{children}</div>
          )}
        </div>
      </div>
    </Card>
  );
}
