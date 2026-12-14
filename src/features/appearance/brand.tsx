import Link from "next/link";

export function Brand({ href = "/" }: { href?: "/" | "#inicio" }) {
  return (
    <Link
      href={href}
      className="inline-flex flex-wrap items-center justify-center gap-2 rounded-control text-center tracking-tight wrap-anywhere hover:text-info"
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
      KuroTech BR
    </Link>
  );
}
