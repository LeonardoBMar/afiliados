import "./catalog.css";
import type { Metadata } from "next";
import { Catalog } from "@/features/design-system/catalog";

export const metadata: Metadata = {
  title: "Sistema de design",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  return <Catalog />;
}
