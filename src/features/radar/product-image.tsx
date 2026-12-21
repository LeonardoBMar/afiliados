"use client";

import {
  CircuitBoard,
  Cpu,
  Fan,
  Gpu,
  HardDrive,
  Headphones,
  Keyboard,
  MemoryStick,
  Monitor,
  Mouse,
  PcCase,
  Plug,
  RectangleHorizontal,
} from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { RadarCard } from "./schemas";

const categoryIcons = {
  cpu: Cpu,
  motherboard: CircuitBoard,
  memory: MemoryStick,
  storage: HardDrive,
  powerSupply: Plug,
  case: PcCase,
  graphics: Gpu,
  cooling: Fan,
  mouse: Mouse,
  keyboard: Keyboard,
  monitor: Monitor,
  headset: Headphones,
  mousepad: RectangleHorizontal,
} satisfies Record<RadarCard["model"]["category"], typeof Mouse>;

type RadarProductImageProps = {
  model: RadarCard["model"];
  category: string;
};
export function RadarProductImage({ model, category }: RadarProductImageProps) {
  const [failed, setFailed] = useState(false);
  const FallbackIcon = categoryIcons[model.category];
  return (
    <figure className="relative aspect-4/3 overflow-hidden rounded-md border border-outline-variant bg-surface-container">
      {model.illustration && !failed ? (
        <Image
          src={`/radar/${model.illustration}.webp`}
          alt=""
          fill
          sizes="(min-width: 1280px) 240px, (min-width: 1024px) 22vw, (min-width: 640px) 45vw, 90vw"
          onError={() => setFailed(true)}
          className="object-cover motion-safe:transition-transform motion-safe:duration-surface-enter motion-safe:ease-ui motion-safe:group-hover:scale-105"
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-on-surface-variant">
          <FallbackIcon size={40} strokeWidth={1.2} aria-hidden="true" />
        </span>
      )}
      <figcaption className="sr-only">
        Ilustração de {category.toLowerCase()}
      </figcaption>
    </figure>
  );
}
