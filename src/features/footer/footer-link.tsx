import Link from "next/link";
import { isInternalRoute } from "@/components/link-for";
import type { ReactNode } from "react";

const footerLinkClasses =
  "inline-flex min-h-6 items-center rounded-sm text-on-surface-variant underline decoration-outline-control underline-offset-4 motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui hover:text-on-surface hover:decoration-current";

type FooterLinkProps = {
  href: string;
  children: ReactNode;
  documentNavigation?: boolean;
};
export function FooterLink({
  href,
  children,
  documentNavigation,
}: FooterLinkProps) {
  // A navegação nativa por fragmento também move o foco para o destino.
  const Destination = !documentNavigation && isInternalRoute(href) ? Link : "a";
  return (
    <Destination href={href} className={footerLinkClasses}>
      {children}
    </Destination>
  );
}
