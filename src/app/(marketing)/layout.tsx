import type { ReactNode } from "react";
import { FullFooter } from "@/features/footer/footer";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <FullFooter />
    </>
  );
}
