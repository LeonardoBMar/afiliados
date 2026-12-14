import { HomeHero } from "@/features/home/hero";
import { MountingModes } from "@/features/home/mounting-modes";
import { CatalogSection } from "./catalog-section";
import { mountingDestinations } from "./header-destinations";
import { HomeSearchExample } from "./home-search-example";
import { catalogSections } from "./sections";

export function HomeExample() {
  const [guided, bench] = mountingDestinations;

  return (
    <CatalogSection {...catalogSections.home}>
      <p className="text-on-surface-variant">
        Demonstração da Home com destinos simulados.
      </p>
      <div className="space-y-section py-gutter-lg">
        <HomeHero heading="h3">
          <HomeSearchExample />
        </HomeHero>
        <MountingModes
          demonstration={{ guided: `#${guided.id}`, bench: `#${bench.id}` }}
        />
      </div>
    </CatalogSection>
  );
}
