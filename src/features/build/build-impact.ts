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
export type BuildImpact = {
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
