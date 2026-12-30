"use client";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";

export type DesktopAccess = {
  href: string;
  section?: "build" | "search" | "offers" | "peripherals";
};

export const DesktopAccessContext = createContext<DesktopAccess | null>(null);

type RenderScope = (children: ReactNode) => ReactNode;
export const DesktopScopeContext = createContext<RenderScope | null>(null);

type DesktopScopeProps = { children: ReactNode };
export function DesktopScope({ children }: DesktopScopeProps) {
  const renderScope = useContext(DesktopScopeContext);
  const access = useContext(DesktopAccessContext);
  return renderScope && !access ? renderScope(children) : children;
}
