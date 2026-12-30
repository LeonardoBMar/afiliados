"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { productReturn } from "@/lib/product-navigation";
import { subscribeLocalData } from "@/lib/search-storage-keys";

type ProductReturnProps = { returnId?: string; models: string[] | null };
export function ProductReturn({ returnId, models }: ProductReturnProps) {
  const origin = useSyncExternalStore(
    subscribeLocalData,
    () => productReturn(returnId, models),
    () => undefined,
  );
  const className =
    "inline-flex min-h-11 items-center gap-2 hover:text-on-surface hover:underline";
  const arrow = <ArrowLeft size={17} aria-hidden="true" />;
  return origin ? (
    <a href={origin} className={className}>
      {arrow}{" "}
      {origin.startsWith("/perifericos#")
        ? "Voltar a Periféricos"
        : "Voltar à busca"}
    </a>
  ) : (
    <Link href="/busca" className={className}>
      {arrow} Ir para a busca
    </Link>
  );
}
