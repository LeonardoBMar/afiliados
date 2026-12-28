import Link from "next/link";
import { isInternalRoute } from "@/components/link-for";
import type { LucideIcon } from "lucide-react";
export function navigationLinkFor(href: string) {
  return isInternalRoute(href) ? Link : "a";
}

export type NavigationLink = {
  href: string;
  name: string;
  support?: { icon: LucideIcon; description: string };
  current?: "page" | "location";
};
