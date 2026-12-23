"use client";
import { ArrowLeft } from "lucide-react";
import { useSyncExternalStore } from "react";
import { productReturn } from "@/lib/product-navigation";
import { subscribeLocalData } from "@/lib/search-storage-keys";

type ProductReturnProps = { returnId?: string; models: string[] };
export function ProductReturn({ returnId, models }: ProductReturnProps) {
  const origin = useSyncExternalStore(
    subscribeLocalData,
    () => productReturn(returnId, models),
    () => undefined,
  );
  return (
    <a
      href={origin ?? "/busca"}
      className="inline-flex min-h-11 items-center gap-2 hover:text-on-surface hover:underline"
    >
      <ArrowLeft size={17} aria-hidden="true" />
      {origin ? "Voltar à busca" : "Ir para a busca"}
    </a>
  );
}
