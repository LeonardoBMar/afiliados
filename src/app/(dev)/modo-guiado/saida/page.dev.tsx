import { SimulatedExit } from "../../simulated-exit";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Saída simulada",
  robots: { index: false, follow: false },
};

export default function SimulatedExitPage() {
  return (
    <SimulatedExit
      origin="Modo Guiado"
      message="Conferimos as ofertas da sua configuração."
    />
  );
}
