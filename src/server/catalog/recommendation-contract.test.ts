import "server-only";
import { vi } from "vitest";
import { recommendationContract } from "../../features/recommendations/source.contract";
import { developmentCatalog } from "./development-source";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ isDevelopment: true }));

recommendationContract((state) =>
  developmentCatalog({
    journey: "recommendation",
    scenario: state === "sellers" ? "comparacao-ofertas" : state,
  }),
);
