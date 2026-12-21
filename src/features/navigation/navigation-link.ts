import Link from "next/link";
import { isInternalRoute } from "@/components/link-for";
export function navigationLinkFor(href: string) {
  return isInternalRoute(href) ? Link : "a";
}

export type NavigationLink = {
  href: string;
  name: string;
  current?: "page" | "location";
};
