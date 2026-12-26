"use client";
import { Plus } from "lucide-react";
import Link from "next/link";
import { createContext, useContext } from "react";
import type { slotFor } from "./operations";
export type Slot = ReturnType<typeof slotFor> | "monitor" | "unknown";
export const ChoosePosition = createContext<
  | ((
      slot: Exclude<Slot, "unknown">,
      target?: string,
      quantity?: number,
    ) => void)
  | null
>(null);

type ChooseProps = {
  slot: Slot;
  label: string;
  target?: { modelId: string; quantity: number; name?: string };
};
export function Choose({ slot, target, label }: ChooseProps) {
  const choose = useContext(ChoosePosition);
  if (slot === "unknown") return null;
  const style =
    "inline-flex min-h-11 items-center gap-1.5 rounded-control border border-outline bg-surface-container-high px-3 text-label-md hover:border-primary";
  return (
    <Link
      className={style}
      href={search(slot)}
      aria-label={target ? `Trocar ${target.name ?? label}` : label}
      onNavigate={(event) => {
        if (choose) {
          event.preventDefault();
          choose(slot, target?.modelId, target?.quantity);
        }
      }}
    >
      {target ? (
        "Trocar"
      ) : (
        <>
          <Plus size={16} aria-hidden="true" />
          {label}
        </>
      )}
    </Link>
  );
}

function search(slot: Slot) {
  if (slot === "peripheral" || slot === "accessory") return "/busca";
  if (slot === "fan") return "/busca?q=ventoinha";
  return `/busca?categoria=${slot === "graphics" ? "placa-de-video" : slot}`;
}
