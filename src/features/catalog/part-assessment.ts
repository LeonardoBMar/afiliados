export type PartAssessment = {
  status: "compatible" | "attention" | "conflict" | "unknown";
  evidence: string;
};
