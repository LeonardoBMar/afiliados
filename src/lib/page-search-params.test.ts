import { expect, it } from "vitest";
import { toUrlSearchParams } from "./page-search-params";

it("preserva parâmetros repetidos e vazios e omite apenas os ausentes", () => {
  const params = toUrlSearchParams({
    jogo: ["cs2", "valorant"],
    prioridade: "fluidez",
    orcamento: "",
    origem: undefined,
  });

  expect(params.getAll("jogo")).toEqual(["cs2", "valorant"]);
  expect(params.get("prioridade")).toBe("fluidez");
  expect(params.get("orcamento")).toBe("");
  expect(params.has("origem")).toBe(false);
});
