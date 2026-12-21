import { FullFooter } from "@/features/footer/footer";
import type { ReactNode } from "react";

type MarketingLayoutProps = { children: ReactNode };
export default function MarketingLayout({ children }: MarketingLayoutProps) {
  return (
    <>
      {children}
      <FullFooter />
    </>
  );
}
