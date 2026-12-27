// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { readLaboratoryTower } from "@/features/search/actions";
import { useSelectionReference } from "./use-selection-reference";

vi.mock("@/features/search/actions", () => ({ readLaboratoryTower: vi.fn() }));
vi.mock("@/features/build/actions", () => ({ readDevelopmentBuild: vi.fn() }));
vi.mock("@/features/build/development-build", () => ({
  useBuildDemoEdits: () => undefined,
}));
vi.mock("@/features/guided-setup/actions", () => ({
  readGuidedParts: vi.fn(),
}));

afterEach(cleanup);

it("consulta a torre temporária uma só vez na remontagem em Strict Mode", async () => {
  vi.mocked(readLaboratoryTower).mockResolvedValue([]);
  const { result } = renderHook(
    () =>
      useSelectionReference({
        origin: "guiado",
        laboratory: true,
        category: "cpu",
        expires: 1000,
      }),
    { wrapper: StrictMode },
  );
  await waitFor(() => expect(result.current).toBeNull());
  expect(readLaboratoryTower).toHaveBeenCalledTimes(1);
});
