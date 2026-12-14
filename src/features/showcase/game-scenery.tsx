import type { Profile } from "../catalog/schemas";

export function GameScenery({ game }: { game: Profile["game"] }) {
  return (
    <svg
      className="aspect-video w-full bg-surface-container text-on-surface"
      viewBox="80 -20 320 180"
      aria-hidden="true"
      focusable="false"
      preserveAspectRatio="xMidYMid slice"
    >
      {game === "cs2" ? (
        <>
          <rect
            width="480"
            y="-20"
            height="180"
            fill="currentColor"
            className="text-warning opacity-15"
          />
          <circle
            cx="302"
            cy="46"
            r="29"
            fill="currentColor"
            className="text-warning opacity-50"
          />
          <path
            d="M0 87 78 58l91 21 47-9 85 17 54-38 125 21v90H0Z"
            fill="currentColor"
            className="text-warning opacity-25"
          />
          <path
            d="M0 34h72v12h26v114H0Zm263 50h45v24h37v52h-82Zm121-62h57v19h39v119h-96Z"
            fill="currentColor"
            className="text-surface-container-high"
          />
          <path
            d="M0 103h52v57H0Zm52-20h90v77H52Zm353 16h75v61h-75Z"
            fill="currentColor"
            className="text-surface"
          />
          <path
            d="M141 160v-32l28-17h39l31 21 154 28Z"
            fill="currentColor"
            className="text-outline"
          />
          <path
            d="m187 112 21 48m24-24 85 24M12 53h60m-60 12h60m321-21h45m-45 12h72"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-warning opacity-35"
          />
        </>
      ) : (
        <>
          <rect
            width="480"
            y="-20"
            height="180"
            fill="currentColor"
            className="text-info opacity-15"
          />
          <path
            d="M328 -20 256 94 429 -20ZM272 -20 218 80 230 82 293 -20Z"
            fill="currentColor"
            className="text-info opacity-25"
          />
          <path
            d="M0 102 155 34l43 51L290 58l190 28v74H0Z"
            fill="currentColor"
            className="text-info opacity-35"
          />
          <path
            d="m0 58 98-38v140H0Zm348 9 63-36 69 35v94H348Z"
            fill="currentColor"
            className="text-surface-container-high"
          />
          <path
            d="m0 79 98-37 36 45-23 73H0Zm412 13 68-25v93h-88Z"
            fill="currentColor"
            className="text-surface"
          />
          <path
            d="m119 160 70-51 96-4 96 55Z"
            fill="currentColor"
            className="text-outline"
          />
          <path
            d="m0 86 93-34 22 28M124 151l71-41m222-14 63-22M275 109l50 34"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-info opacity-70"
          />
        </>
      )}
    </svg>
  );
}
