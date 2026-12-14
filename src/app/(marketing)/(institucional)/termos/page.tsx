import type { Metadata } from "next";
import { Terms } from "@/features/institutional/terms";

export const metadata: Metadata = {
  title: "Termos de uso",
  description:
    "Entenda as condições de consulta das informações do KuroTech BR e como as compras acontecem nas lojas.",
  alternates: { canonical: "/termos" },
  robots: { index: false, follow: true },
};

export default function TermsPage() {
  return <Terms />;
}
