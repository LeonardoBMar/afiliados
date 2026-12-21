import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { isInternalRoute } from "@/components/link-for";
import { EditorialFragmentFocus } from "./editorial-fragment-focus";
import type { ReactNode } from "react";
export type EditorialSection = {
  id: string;
  title: string;
  content: ReactNode;
};
const inlineLinkClasses =
  "rounded-sm font-medium text-on-surface underline decoration-outline-control underline-offset-4 hover:text-info";
type EditorialLinkProps = {
  href: string;
  children: ReactNode;
};
type EditorialPageProps = {
  title: string;
  introduction: string;
  sections: readonly EditorialSection[];
};
export function EditorialLink({ href, children }: EditorialLinkProps) {
  const Destination = isInternalRoute(href) ? Link : "a";
  return (
    <Destination href={href} className={inlineLinkClasses}>
      {children}
    </Destination>
  );
}
export function EditorialPage({
  title,
  introduction,
  sections,
}: EditorialPageProps) {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-gutter-md py-gutter-xl sm:px-page-margin lg:py-section">
      <div className="space-y-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg inset-shadow-specular sm:p-gutter-xl lg:px-section lg:py-12">
        <h1 className="text-display-lg-mobile md:text-display-lg">{title}</h1>
        <p className="max-w-2xl text-body-lg text-on-surface-variant">
          {introduction}
        </p>
      </div>
      <div className="mt-gutter-xl grid items-start gap-gutter-xl lg:mt-12 lg:grid-cols-4 lg:gap-section">
        <nav
          aria-label="Nesta página"
          className="min-w-0 rounded-md border border-outline-variant bg-surface-container-low p-gutter-md lg:sticky lg:top-28"
        >
          <p
            aria-hidden="true"
            className="px-gutter-sm text-label-md font-semibold"
          >
            Nesta página
          </p>
          <ul className="mt-gutter-xs">
            {sections.map(({ id, title }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-control px-gutter-sm py-2 text-body-md text-on-surface-variant underline decoration-outline-control underline-offset-4 hover:bg-surface-container hover:text-on-surface"
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl min-w-0 divide-y divide-outline-variant lg:col-span-3">
          {sections.map(({ id, title, content }) => (
            <section
              key={id}
              aria-labelledby={id}
              className="space-y-gutter-md py-gutter-xl first:pt-0"
            >
              <h2
                id={id}
                tabIndex={-1}
                className="w-fit max-w-full scroll-mt-28 rounded-sm text-headline-lg-mobile wrap-anywhere md:text-headline-lg"
              >
                {title}
              </h2>
              <div className="space-y-gutter-md text-body-lg text-on-surface-variant">
                {content}
              </div>
            </section>
          ))}
          <div className="pt-gutter-lg">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center gap-gutter-sm rounded-control px-gutter-sm text-label-lg underline decoration-outline-control underline-offset-4 hover:bg-surface-container hover:text-on-surface"
            >
              <ArrowLeft aria-hidden="true" size={16} />
              Voltar à Home
            </Link>
          </div>
        </article>
      </div>
      <EditorialFragmentFocus sectionIds={sections.map(({ id }) => id)} />
    </main>
  );
}
