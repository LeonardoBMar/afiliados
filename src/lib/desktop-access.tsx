"use client";
import { createContext } from "react";

export type DesktopAccess = {
  href: string;
  section?: "build" | "search" | "offers";
};

export const DesktopAccessContext = createContext<DesktopAccess | null>(null);
