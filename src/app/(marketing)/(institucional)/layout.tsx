import type { ReactNode } from "react";
import { Header } from "@/features/navigation/header";

export default function InstitutionalLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <>
      <Header home={false} />
      {children}
    </>
  );
}
