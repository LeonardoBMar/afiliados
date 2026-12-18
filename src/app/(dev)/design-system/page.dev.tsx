import "./catalog.css";
import type { Metadata } from "next";
import { developmentBuildCounts } from "@/server/build/development-fixtures";
import { Catalog } from "@/features/design-system/catalog";

export const metadata: Metadata = {
  title: "Sistema de design",
  robots: { index: false, follow: false },
};

export default async function DesignSystemPage() {
  return <Catalog buildCounts={await developmentBuildCounts()} />;
}
