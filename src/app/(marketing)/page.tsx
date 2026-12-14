import type { Metadata } from "next";
import { Brand } from "@/features/appearance/brand";
import { ThemeSwitch } from "@/features/appearance/theme-switch";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <main className="m-auto flex flex-col items-center gap-gutter-lg p-gutter-md">
      <h1 className="text-headline-lg-mobile md:text-headline-lg">
        <Brand />
      </h1>
      <ThemeSwitch />
    </main>
  );
}
