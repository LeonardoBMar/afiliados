import type { Metadata } from "next";
import { Privacy } from "@/features/institutional/privacy";
import { BuildPrivacyControls } from "@/app/build-development-provider";

export const metadata: Metadata = {
  title: "Privacidade",
  description:
    "Conheça os dados usados na versão atual do KuroTech BR e os controles de privacidade disponíveis.",
  alternates: { canonical: "/privacidade" },
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return <Privacy controls={<BuildPrivacyControls />} />;
}
