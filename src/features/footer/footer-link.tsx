import type { ReactNode } from "react";

const footerLinkClasses =
  "inline-flex min-h-6 items-center rounded-sm text-on-surface-variant underline decoration-outline-control underline-offset-4 transition-colors duration-state-change ease-ui hover:text-on-surface hover:decoration-current motion-reduce:transition-none";

export function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  // A navegação nativa por fragmento também move o foco para o destino.
  return (
    <a href={href} className={footerLinkClasses}>
      {children}
    </a>
  );
}
