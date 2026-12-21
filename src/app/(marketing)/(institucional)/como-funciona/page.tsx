import { Methodology } from "@/features/institutional/methodology";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Como funciona",
  description:
    "Entenda como o KuroTech BR revisa configurações, avalia estimativas de FPS e compara preços das peças no PIX.",
  alternates: { canonical: "/como-funciona" },
};

export default function MethodologyPage() {
  return <Methodology />;
}
