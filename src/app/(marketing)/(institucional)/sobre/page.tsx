import type { Metadata } from "next";
import { About } from "@/features/institutional/about";

export const metadata: Metadata = {
  title: "Sobre o KuroTech BR",
  description:
    "Conheça o projeto editorial brasileiro que ajuda quem está escolhendo as peças do primeiro PC gamer.",
  alternates: { canonical: "/sobre" },
};

export default function AboutPage() {
  return <About />;
}
