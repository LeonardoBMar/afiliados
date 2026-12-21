"use client";
import { useId } from "react";
const bladeAngles = Array.from({ length: 11 }, (_, index) =>
  ((index * 360) / 11).toFixed(1),
);
export function Layers() {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 190"
      className="hidden w-80 shrink-0 text-on-surface-variant md:block lg:w-96"
    >
      <defs>
        <pattern
          id={`${id}-grid`}
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="0.9" fill="currentColor" opacity=".28" />
        </pattern>
        <linearGradient id={`${id}-plate`} x2="1" y2="1">
          <stop stopColor="var(--surface-container-high)" />
          <stop offset="1" stopColor="var(--surface-container-low)" />
        </linearGradient>
        <path
          id={`${id}-layer`}
          d="M204 5q6-3 12 0l108 48q7 3 0 6L216 107q-6 3-12 0L96 59q-7-3 0-6Z"
        />
      </defs>
      <rect width="420" height="190" fill={`url(#${id}-grid)`} />
      <g fill="none" stroke="currentColor" strokeWidth=".8">
        <path
          d="M17 25h65l288 128h36M402 25h-64L50 153H17"
          strokeDasharray="3 5"
        />
        <path d="M28 8v10m-5-5h10m355 0h10m-5-5v10M28 171v10m-5-5h10m355 0h10m-5-5v10" />
      </g>
      <g fill={`url(#${id}-plate)`} strokeLinejoin="round">
        <use href={`#${id}-layer`} y="76" stroke="currentColor" />
        <use href={`#${id}-layer`} y="66" stroke="var(--outline-control)" />
        <use href={`#${id}-layer`} y="44" stroke="var(--success)" />
        <use href={`#${id}-layer`} y="22" stroke="var(--info)" />
        <use href={`#${id}-layer`} stroke="var(--on-surface)" />
      </g>
      <g
        transform="matrix(1 .44 -1 .44 210 19)"
        stroke="var(--on-surface)"
        strokeLinejoin="round"
        fill="none"
      >
        <rect x="10" y="10" width="64" height="64" rx="8" strokeWidth="3" />
        <path
          d="M30 27v30m0-15 21-15M40 35l18 22"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
export function GraphicsCard() {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 134"
      className="w-full max-w-72 text-on-surface"
    >
      <defs>
        <linearGradient id={`${id}-housing`} x2=".8" y2="1">
          <stop stopColor="var(--on-surface-variant)" />
          <stop offset=".25" stopColor="var(--outline)" />
          <stop offset=".5" stopColor="var(--surface-container-high)" />
          <stop offset="1" stopColor="var(--outline-control)" />
        </linearGradient>
        <g id={`${id}-rotor`}>
          <circle
            r="48"
            fill="var(--surface)"
            stroke="var(--outline-control)"
          />
          {bladeAngles.map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle})`}
              d="M-5-13Q-2-37 8-44Q23-40 25-34Q10-32 2-12Z"
              fill={`url(#${id}-housing)`}
              stroke="var(--outline-control)"
              strokeWidth=".5"
            />
          ))}
          <circle
            r="14"
            fill="var(--surface-container-high)"
            stroke="var(--outline-control)"
          />
          <path
            d="M-5-6V6M-5 0 4-6M-1-2 5 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </g>
      </defs>
      <path d="M33 14h-8v100h-8V9h16z" fill="var(--outline-control)" />
      <path
        d="M49 117v8h22v-8m6 0v8h90v-8"
        stroke="var(--warning)"
        fill="var(--warning)"
      />
      <path
        d="M40 10h224l13 13v82l-13 13H40l-10-10V20Z"
        fill={`url(#${id}-housing)`}
        stroke="var(--outline-control)"
      />
      <path
        d="M40 10h63L30 69V20Zm224 108h-63l76-59v46Z"
        fill="var(--surface)"
        opacity=".64"
      />
      <use href={`#${id}-rotor`} x="95" y="64" />
      <use href={`#${id}-rotor`} x="213" y="64" />
    </svg>
  );
}
