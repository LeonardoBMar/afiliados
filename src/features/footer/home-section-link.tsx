"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { FooterLink } from "./footer-link";

export function HomeSectionLink({
  fragment,
  children,
}: {
  fragment: `#${string}`;
  children: ReactNode;
}) {
  // Na Home, trocar apenas o fragmento preserva os filtros da URL.
  const onHome = usePathname() === "/";
  return (
    <FooterLink href={onHome ? fragment : `/${fragment}`}>
      {children}
    </FooterLink>
  );
}
