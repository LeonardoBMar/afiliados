"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function HomeSectionLink({
  fragment,
  className,
  children,
}: {
  fragment: `#${string}`;
  className: string;
  children: ReactNode;
}) {
  // Na Home, trocar apenas o fragmento preserva os filtros da URL.
  const onHome = usePathname() === "/";
  return (
    <a href={onHome ? fragment : `/${fragment}`} className={className}>
      {children}
    </a>
  );
}
