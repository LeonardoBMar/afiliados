// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { currentEntry, dialogEntry, pushDialogEntry } from "./dialog-history";

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "");
});

it.each([
  "",
  "antigo",
  { id: "", source: "x" },
  { id: crypto.randomUUID(), source: 5 },
])("ignora marcador de diálogo inválido %j", (marker) => {
  history.replaceState({ kurotechDialog: marker }, "");
  expect(dialogEntry()).toBeUndefined();
});

it("sem Navigation API identifica a entrada mesmo com URLs iguais", async () => {
  vi.stubGlobal("navigation", undefined);
  history.replaceState({ guidedAttempt: "anterior" }, "");
  const { origin } = pushDialogEntry();
  expect(currentEntry()).not.toEqual(origin);
  const popped = new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true }),
  );
  history.back();
  await popped;
  expect(currentEntry()).toEqual(origin);
  expect(history.state.guidedAttempt).toBe("anterior");
});
