import Link from "next/link";

type BrandProps = {
  href?: "/" | `#${string}`;
  current?: "page" | "location";
  compact?: boolean;
};

export function Brand({ href = "/", current, compact }: BrandProps) {
  const BrandLink = href === "/" ? Link : "a";

  return (
    <BrandLink
      href={href}
      aria-current={current}
      className="inline-flex flex-wrap items-center justify-center gap-2 rounded-control text-center tracking-tight wrap-anywhere hover:text-info aria-[current=location]:text-info aria-[current=location]:underline"
      translate="no"
    >
      <svg
        aria-hidden="true"
        className="size-8 shrink-0"
        viewBox="0 0 32 32"
        fill="currentColor"
      >
        <rect width="32" height="32" rx="7" />
        <path
          d="M11 9v14m0-7 9-7m-4.5 3.5L23 23"
          fill="none"
          className="stroke-surface"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
        />
      </svg>
      <span
        className={
          compact ? "max-[18rem]:sr-only @max-[8rem]:sr-only" : undefined
        }
      >
        KuroTech BR
      </span>
    </BrandLink>
  );
}
