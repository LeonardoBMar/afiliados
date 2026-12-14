import type { Metadata } from "next";
import { Header } from "@/features/navigation/header";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <>
      <Header />
      <main className="mx-auto my-auto px-gutter-md py-section text-center">
        <h1 className="mx-auto max-w-3xl text-display-lg-mobile md:text-display-lg">
          Escolha as peças do seu primeiro PC gamer
        </h1>
      </main>
    </>
  );
}
