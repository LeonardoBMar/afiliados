"use client";

import { PcCase } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { TowerIllustration } from "./schemas";

export function TowerImage({
  illustration,
}: {
  illustration: TowerIllustration | undefined;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className="grid gap-2">
      <div className="group relative isolate aspect-4/3 overflow-hidden rounded-control bg-surface-container">
        {illustration && !failed ? (
          <Image
            src={`/imagens/vitrine/${illustration}.webp`}
            alt="Imagem ilustrativa da torre"
            sizes="(max-width: 639px) calc(100vw - 82px), (max-width: 1023px) calc(50vw - 93px), (max-width: 1215px) calc(33vw - 73px), 318px"
            fill
            onError={() => setFailed(true)}
            className="object-cover motion-safe:transition-transform motion-safe:duration-state-change motion-safe:group-hover:scale-105"
          />
        ) : (
          <div
            className="grid h-full place-items-center bg-surface-container-high text-on-surface-variant"
            role="img"
            aria-label="Ilustração genérica de uma torre"
          >
            <PcCase className="size-16" strokeWidth={1} aria-hidden="true" />
          </div>
        )}
      </div>
      <figcaption className="text-body-sm text-on-surface-variant">
        Ilustração do gabinete
      </figcaption>
    </figure>
  );
}
