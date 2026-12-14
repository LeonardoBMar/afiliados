import type { Metadata } from "next";
import { Transparency } from "@/features/institutional/transparency";

export const metadata: Metadata = {
  title: "Transparência",
  description:
    "Saiba como funcionam os links de afiliados, a independência editorial e o monitoramento de lojas do KuroTech BR.",
  alternates: { canonical: "/transparencia" },
};

export default function TransparencyPage() {
  return <Transparency />;
}
