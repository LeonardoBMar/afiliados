import { DesktopNavigation } from "@/features/navigation/desktop-navigation";
import {
  buildDestination,
  desktopHeaderSection,
  mountingDestinations,
  searchDestination,
  sectionDestinations,
} from "@/features/navigation/desktop-destinations";
import { CatalogSection } from "./catalog-section";

const destinations = [
  ...mountingDestinations,
  ...sectionDestinations,
  searchDestination,
  buildDestination,
];

export function HeaderExample() {
  return (
    <CatalogSection {...desktopHeaderSection}>
      <p className="text-body-md text-on-surface-variant">
        Demonstração com destinos simulados nesta página.
      </p>
      <div className="hidden lg:block">
        <DesktopNavigation />
        <ul className="mt-gutter-lg grid gap-gutter-md lg:grid-cols-3">
          {destinations.map(({ id, name }) => (
            <li key={id}>
              <h3
                id={id}
                tabIndex={-1}
                className="rounded-control border border-outline-variant bg-surface-container-low p-gutter-md text-title-md"
              >
                {name}
              </h3>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-body-md text-on-surface-variant lg:hidden">
        Amplie a área da página para testar a navegação desktop.
      </p>
    </CatalogSection>
  );
}
