import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  return (
    <main className="m-auto p-gutter-lg">
      <h1
        className="text-headline-lg-mobile md:text-headline-lg"
        translate="no"
      >
        KuroTech BR
      </h1>
    </main>
  );
}
