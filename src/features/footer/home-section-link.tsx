"use client";

import { usePathname } from "next/navigation";
import { FooterLink } from "./footer-link";
import type { ReactNode } from "react";

type HomeSectionLinkProps = {
  fragment: `#${string}`;
  children: ReactNode;
};
export function HomeSectionLink({ fragment, children }: HomeSectionLinkProps) {
  // Na Home, trocar apenas o fragmento preserva os filtros da URL.
  const onHome = usePathname() === "/";
  return (
    <FooterLink href={onHome ? fragment : `/${fragment}`}>
      {children}
    </FooterLink>
  );
}
