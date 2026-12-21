import { CatalogSection } from "./catalog-section";
import { HeaderBuildPreview } from "./header-build-preview";
import { HeaderDemoNavigation } from "./header-demo-navigation";
import { destinations, headerExampleSection } from "./header-destinations";

type HeaderExampleProps = {
  buildCounts: readonly number[];
};
export function HeaderExample({ buildCounts }: HeaderExampleProps) {
  return (
    <CatalogSection {...headerExampleSection}>
      <p className="text-body-md text-on-surface-variant">
        Demonstração com destinos e montagem de teste.
      </p>
      <HeaderBuildPreview counts={buildCounts}>
        <HeaderDemoNavigation />
      </HeaderBuildPreview>
      <ul className="grid gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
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
    </CatalogSection>
  );
}
