"use client";
import { Workbench } from "@/features/build/workbench";
import { ProductQuickView } from "@/features/product/quick-view";
export function Bench() {
  return <Workbench QuickView={ProductQuickView} />;
}
