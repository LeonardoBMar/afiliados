import { Card } from "@/components/ui/card";
import { fullCategoryLabels } from "@/features/catalog/category-labels";
import { OfferTerms } from "./offer-terms";
import { RadarProductImage } from "./product-image";
import type { RadarScenario } from "./preview-scenarios";
import type { RadarCard } from "./schemas";

export const radarEmptyMessage = "Nenhuma oferta válida disponível no momento.";

export const radarGridClasses =
  "grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4";

type RadarOfferGridProps = {
  cards: RadarCard[];
  scenario: RadarScenario;
};
export function RadarOfferGrid({ cards, scenario }: RadarOfferGridProps) {
  return (
    <ul className={radarGridClasses} aria-label="Ofertas por modelo">
      {cards.map((card) => (
        <li key={card.model.id} className="grid min-w-0">
          <RadarOfferCard card={card} scenario={scenario} />
        </li>
      ))}
    </ul>
  );
}

function RadarOfferCard({
  card,
  scenario,
}: {
  card: RadarCard;
  scenario: RadarScenario;
}) {
  return (
    <article className="grid wrap-anywhere">
      <Card className="group">
        <RadarProductImage
          model={card.model}
          category={fullCategoryLabels[card.model.category]}
        />
        <OfferTerms
          key={`${scenario}:${card.selection}`}
          initial={card}
          scenario={scenario}
          category={fullCategoryLabels[card.model.category]}
        />
      </Card>
    </article>
  );
}
