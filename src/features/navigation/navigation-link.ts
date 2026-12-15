import Link from "next/link";

export type NavigationLink = {
  href: string;
  name: string;
  current?: "page" | "location";
};

export function navigationLinkFor(href: string) {
  return href.startsWith("#") ? "a" : Link;
}
