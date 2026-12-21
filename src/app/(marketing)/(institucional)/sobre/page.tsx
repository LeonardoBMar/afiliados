import { About } from "@/features/institutional/about";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sobre",
  description:
    "Conheça o projeto editorial brasileiro que ajuda quem está escolhendo as peças do primeiro PC gamer.",
  alternates: { canonical: "/sobre" },
};

export default function AboutPage() {
  return <About />;
}
