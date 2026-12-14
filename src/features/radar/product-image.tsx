"use client";

import { CircuitBoard, Mouse } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { RadarCard } from "./schemas";

export function RadarProductImage({
  model,
  category,
}: {
  model: RadarCard["model"];
  category: string;
}) {
  const [failed, setFailed] = useState(false);
  const FallbackIcon = model.kind === "component" ? CircuitBoard : Mouse;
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
