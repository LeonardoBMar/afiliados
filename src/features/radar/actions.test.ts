import { expect, it, vi } from "vitest";
import { retryRadar, verifyRadarSelection } from "./actions";
import { readRadar, revalidateRadar } from "./dal";
vi.mock("./dal", () => ({ readRadar: vi.fn(), revalidateRadar: vi.fn() }));
it("rejeita entrada inválida no Radar sem consultar a DAL", async () => {
  await expect(retryRadar({}, "full-radar")).resolves.toEqual({
    status: "failed",
  });
  await expect(verifyRadarSelection(null, "full-radar")).resolves.toEqual({
    status: "unavailable",
  });
  expect(readRadar).not.toHaveBeenCalled();
  expect(revalidateRadar).not.toHaveBeenCalled();
});
