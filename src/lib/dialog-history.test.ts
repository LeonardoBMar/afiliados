// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { currentEntry, dialogEntry, pushDialogEntry } from "./dialog-history";

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, "");
});

it.each(["", "antigo", { id: "", source: "x" }, { id: "1-2-3", source: 5 }])(
  "ignora marcador de diálogo inválido %j",
  (marker) => {
    history.replaceState({ kurotechDialog: marker }, "");
    expect(dialogEntry()).toBeUndefined();
  },
);

it("sem Navigation API identifica a entrada mesmo com URLs iguais", async () => {
  vi.stubGlobal("navigation", undefined);
  vi.stubGlobal("crypto", {
    getRandomValues: crypto.getRandomValues.bind(crypto),
  });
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
