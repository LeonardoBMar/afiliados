import { expect, it } from "vitest";
import { ownedGroups } from "./ci-processes.mjs";

it("inclui o servidor destacado, sem atingir os grupos do terminal e de outro checkout", () => {
  const table = `
 18 17 18
 16 15 15
 15 10 15
 17 16 15
 19 18 18
 20 10 20
 21 20 21
 10 1 10`;
  expect([...ownedGroups(15, table)]).toEqual([15, 18]);
});
