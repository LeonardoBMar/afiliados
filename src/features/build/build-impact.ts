export type PartExchange = {
  uncertainties?: string[];
  from?: string;
  to: string;
  previousCents?: number;
  differenceCents?: number;
  retained?: boolean;
  nextCents?: number;
};
type CostSummary = {
  status: "empty" | "subtotal" | "total";
  knownCents: number;
  pending: number;
};
export type DesktopPreview = {
  name: string;
  slug: string;
  revision: number;
  budgetCents: number;
  priceCents?: number;
  items: {
    modelId: string;
    name: string;
    quantity: number;
    unitsPerKit?: number;
    included: string[];
    reused: boolean;
    priceCents?: number;
  }[];
};
export type BuildImpact = {
  desktop?: DesktopPreview;
  exchange?: PartExchange;
  peripherals?: CostSummary;
  accessories?: CostSummary;
  quoteChange?: { previousCents: number; currentCents: number };
  differenceCents?: number;
  totalCents?: number;
  subtotalCents?: number;
  pc?: CostSummary;
  balanceCents?: number;
  overBudgetCents?: number;
} & (
  | { compatibility: "unknown" | "compatible" }
  | { compatibility: "conflict"; conflicts: readonly string[] }
);
