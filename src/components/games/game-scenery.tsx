"use client";

import { Gamepad2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import cs2 from "@/components/games/covers/cs2.jpg";
import valorant from "@/components/games/covers/valorant.jpg";
import type { Game } from "@/features/catalog/schemas";

const covers = { cs2, valorant } satisfies Record<Game, typeof cs2>;
const opacityClasses = {
  selected: "opacity-100",
  idle: "opacity-80",
};

type GameSceneryProps = {
  game: Game;
  sizes?: string;
  selected?: boolean;
  loading?: "eager" | "lazy";
};
export function GameScenery({
  game,
  sizes = "(min-width: 1280px) 594px, (min-width: 640px) calc(50vw - 46px), calc(100vw - 34px)",
  selected = false,
  loading = "lazy",
}: GameSceneryProps) {
  const [failed, setFailed] = useState(false);
  const opacity = opacityClasses[selected ? "selected" : "idle"];
  return (
    <span
      className="relative grid aspect-video place-items-center overflow-hidden bg-surface-container text-on-surface-variant"
      aria-hidden="true"
    >
      {failed ? (
        <Gamepad2 size={48} strokeWidth={1} />
      ) : (
        <Image
          onError={() => setFailed(true)}
          src={covers[game]}
          alt=""
          fill
          loading={loading}
          sizes={sizes}
          className={`object-cover ${opacity} group-hover:opacity-100 motion-safe:transition-opacity motion-safe:duration-state-change motion-safe:ease-ui`}
        />
      )}
    </span>
  );
}
