import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Catalog } from "@/features/design-system/catalog";
import { isDevelopment } from "@/lib/env/server";

export function generateMetadata(): Metadata {
  if (!isDevelopment) return {};

  return {
    title: "Sistema de design",
    robots: { index: false, follow: false },
  };
}

export default function DesignSystemPage() {
  if (!isDevelopment) notFound();
  return <Catalog />;
}
