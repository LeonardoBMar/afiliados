import "./catalog.css";
import { Catalog } from "@/features/design-system/catalog";
import { developmentBuildCounts } from "@/server/build/development-fixtures";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sistema de design",
  robots: { index: false, follow: false },
};

export default async function DesignSystemPage() {
  return <Catalog buildCounts={await developmentBuildCounts()} />;
}
