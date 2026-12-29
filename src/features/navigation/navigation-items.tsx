"use client";
import { useId } from "react";
import { navigationLinkFor } from "./navigation-link";
import type { NavigationLink } from "./navigation-link";
type NavigationItemsProps = {
  links: readonly NavigationLink[];
  onClose: () => void;
};
export function NavigationItems({ links, onClose }: NavigationItemsProps) {
  const id = useId();
  return (
    <>
      {links.map(({ href, name, current, support }, index) => {
        const descriptionId = support
          ? `${id}-description-${index}`
          : undefined;
        const MenuLink = navigationLinkFor(href);
        return (
          <li key={href}>
            <MenuLink
              href={href}
              aria-current={current}
              aria-label={support ? name : undefined}
              aria-describedby={descriptionId}
              className="flex min-h-11 items-center gap-3 rounded-control px-3 text-label-lg text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface aria-[current]:bg-surface-container-high aria-[current]:text-on-surface aria-[current]:underline motion-safe:transition-colors motion-safe:duration-state-change motion-safe:ease-ui"
              onClick={onClose}
            >
              {support && (
                <support.icon
                  size={18}
                  aria-hidden="true"
                  className="shrink-0"
                />
              )}
              <span className="py-2">
                {name}
                {support && (
                  <span
                    id={descriptionId}
                    className="block text-body-sm text-on-surface-variant"
                  >
                    {support.description}
                  </span>
                )}
              </span>
            </MenuLink>
          </li>
        );
      })}
    </>
  );
}
