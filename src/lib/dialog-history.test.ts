// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  currentEntry,
  dialogEntry,
  pushDialogEntry,
  requestDialogClose,
} from "./dialog-history";

afterEach(() => {
  vi.restoreAllMocks();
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

function openDialog() {
  const dialog = document.createElement("dialog");
  dialog.open = true;
  // O jsdom não implementa o fechamento nativo.
  dialog.close = () => {
    dialog.open = false;
  };
  return dialog;
}
it("aguarda a volta em andamento sem liberar o foco nem voltar duas vezes", () => {
  const dialog = openDialog();
  const entry = pushDialogEntry();
  const back = vi.spyOn(history, "back").mockImplementation(() => {});
  requestDialogClose(dialog, entry);
  requestDialogClose(dialog, entry);
  expect(back).toHaveBeenCalledOnce();
  expect(dialog.open).toBe(true);
});
it.each(["ausente", "substituída"])(
  "fecha só o diálogo com entrada %s",
  (reason) => {
    const dialog = openDialog();
    const entry = reason === "ausente" ? null : pushDialogEntry();
    pushDialogEntry();
    const back = vi.spyOn(history, "back");
    requestDialogClose(dialog, entry);
    expect(back).not.toHaveBeenCalled();
    expect(dialog.open).toBe(false);
  },
);
it("fecha localmente se o navegador bloquear Voltar", () => {
  const dialog = openDialog();
  const entry = pushDialogEntry();
  vi.spyOn(history, "back").mockImplementation(() => {
    throw new DOMException("Bloqueado", "SecurityError");
  });
  requestDialogClose(dialog, entry);
  expect(dialog.open).toBe(false);
});
