export function isInternalRoute(href: string) {
  return href.startsWith("/") && !href.startsWith("//") && !href.includes("#");
}
