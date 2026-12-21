import {
  CircuitBoard,
  Cpu,
  MemoryStick,
  Monitor,
  Package,
  PcCase,
  Plug,
} from "lucide-react";
import Image from "next/image";
import { formatBrlFromCents } from "@/lib/format-currency";
import { optionLabel } from "./facet-labels";
import { discount } from "./facets";
import type { ResultItem } from "./result-schemas";
type IllustrationProps = { item: ResultItem; preload?: boolean };
type ItemPriceProps = { item: ResultItem; variant?: "card" | "table" };
const priceSizes = { card: "text-mono-md", table: "text-mono-sm" };
const icons: Record<string, typeof Cpu> = {
  memory: MemoryStick,
  case: PcCase,
  motherboard: CircuitBoard,
  powerSupply: Plug,
  accessory: Package,
  desktop: Monitor,
};

export function Illustration({ item, preload = false }: IllustrationProps) {
  const Icon =
    icons[item.category ?? item.kind] ??
    (item.kind === "accessory" ? Package : Cpu);
  return (
    <div
      data-search-illustration
      className="grid w-full max-w-96 place-items-center rounded-md border border-outline-variant bg-surface p-2"
    >
      {item.thumbnail ? (
        <Image
          src={item.thumbnail}
          alt=""
          preload={preload}
          width={320}
          height={240}
          sizes="(max-width:640px) 85vw, 260px"
          className="aspect-square w-full rounded-sm object-contain"
        />
      ) : (
        <div className="grid aspect-square w-full place-items-center text-on-surface-variant">
          <Icon size={64} strokeWidth={1} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
export function ItemPrice({ item, variant = "card" }: ItemPriceProps) {
  if (!item.pixCents)
    return (
      <span className="text-body-sm text-on-surface-variant">
        Preço pendente
      </span>
    );
  return (
    <span className="grid gap-1">
      {item.referenceCents !== undefined && (
        <span className="text-label-sm text-on-surface-variant">
          Em promoção · <s>{formatBrlFromCents(item.referenceCents)}</s> ·{" "}
          {Math.floor(100 * discount(item))}% de desconto
        </span>
      )}
      <span className={`font-mono tabular-nums ${priceSizes[variant]}`}>
        {formatBrlFromCents(item.pixCents)}
      </span>
      {item.highlight && (
        <span className="text-label-sm">Destaque do Radar</span>
      )}
      {item.benefits?.map((value) => (
        <span className="text-label-sm" key={value}>
          {optionLabel("beneficio", value)}
        </span>
      ))}
      {item.coverage && <span className="text-label-sm">{item.coverage}</span>}{" "}
      {variant === "card" && (
        <span className="text-label-sm text-on-surface-variant">
          {item.kind === "configuration"
            ? "Soma das peças no PIX"
            : [item.store, "PIX"].filter(Boolean).join(" · ")}
        </span>
      )}
    </span>
  );
}
