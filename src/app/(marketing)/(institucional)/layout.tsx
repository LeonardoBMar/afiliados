import { Header } from "@/features/navigation/header";
import type { ReactNode } from "react";

type InstitutionalLayoutProps = {
  children: ReactNode;
};
export default function InstitutionalLayout({
  children,
}: InstitutionalLayoutProps) {
  return (
    <>
      <Header home={false} />
      {children}
    </>
  );
}
