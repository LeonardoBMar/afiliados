// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { openBuildStore } from "./local-store";
import { SelectionReview } from "./selection-review";
import type { ReadBuild } from "./local-store";

vi.mock("./actions", () => ({ readDevelopmentBuildImpact: vi.fn() }));
vi.mock("./development-build", () => ({ useBuildDemoEdits: () => edits }));

let store: ReturnType<typeof openBuildStore>;
const edits = { getStore: () => store, record: vi.fn() };
afterEach(() => {
  cleanup();
  store.close();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function select(read: ReadBuild = async () => ({ status: "unavailable" })) {
  let raw: string | null = null;
  const write = vi.fn((_key: string, value: string) => {
    raw = value;
  });
  store = openBuildStore(read, () => ({ getItem: () => raw, setItem: write }));
  const valid = vi.fn(() => true);
  const committed = vi.fn();
  const complete = vi.fn();
  const props = {
    snapshot: store.getSnapshot(),
    choice: { role: "graphics", id: "gpu-4060-ti", quantity: 1 },
    assessment: { status: "unknown", evidence: "Sem referência" },
    temporary: false,
    valid,
    onCommitted: committed,
    onConflict: vi.fn(),
    onComplete: complete,
    onCancel: vi.fn(),
  } as const;
  const view = render(
    <StrictMode>
      <SelectionReview {...props} />
    </StrictMode>,
  );
  return { ...view, write, valid, committed, complete };
}

it.each(["desmontagem", "expiração"])(
  "descarta a gravação enfileirada após %s",
  async (reason) => {
    const lock = Promise.withResolvers<void>();
    const request = vi.fn(async (_key: string, enter: () => unknown) => {
      await lock.promise;
      return enter();
    });
    vi.stubGlobal("navigator", { locks: { request } });
    const view = select();
    await waitFor(() => expect(request).toHaveBeenCalledOnce());
    if (reason === "desmontagem") view.unmount();
    else view.valid.mockReturnValue(false);
    await act(async () => {
      lock.resolve();
      await request.mock.results[0]?.value;
    });
    expect(view.write).not.toHaveBeenCalled();
    expect(view.committed).not.toHaveBeenCalled();
    expect(edits.record).not.toHaveBeenCalled();
    expect(view.complete).not.toHaveBeenCalled();
  },
);

it("registra uma só gravação confirmada antes dos preços e ignora a resposta após sair", async () => {
  const prices = Promise.withResolvers<Awaited<ReturnType<ReadBuild>>>();
  const view = select(() => prices.promise);
  await waitFor(() => expect(view.committed).toHaveBeenCalledOnce());
  expect(view.write).toHaveBeenCalledOnce();
  expect(edits.record).toHaveBeenCalledOnce();
  view.unmount();
  await act(async () => {
    prices.resolve({ status: "unavailable" });
    await prices.promise;
  });
  expect(view.complete).not.toHaveBeenCalled();
  expect(edits.record).toHaveBeenCalledOnce();
});
