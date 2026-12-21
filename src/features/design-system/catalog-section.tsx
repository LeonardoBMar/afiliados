import type { ReactNode } from "react";

type CatalogSectionProps = { id: string; title: string; children: ReactNode };

export function CatalogSection({ id, title, children }: CatalogSectionProps) {
  const headingId = `${id}-titulo`;
  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={headingId}
      className="scroll-mt-28 space-y-6"
    >
      <h2
        id={headingId}
        className="text-headline-lg-mobile md:text-headline-lg"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
