import { TowerCard } from "./tower-card";
import type { Showcase } from "./schemas";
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
