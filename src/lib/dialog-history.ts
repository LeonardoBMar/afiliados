import { z } from "zod";

const navigationSchema = z.object({
  currentEntry: z.object({ key: z.string().min(1) }),
});

export function nativeEntryKey() {
  // A chave continua associada à entrada quando o App Router reescreve history.state.
  const navigation: unknown = Reflect.get(window, "navigation");
  return navigationSchema.safeParse(navigation).data?.currentEntry.key;
}

const marker = z.string().regex(/^\d+-\d+-\d+$/);
const stateSchema = z.object({
  kurotechOrigin: marker.optional(),
  kurotechDialog: z
    .object({
      id: marker,
      source: z.string().trim().min(1).optional(),
    })
    .optional(),
});

function state() {
  const input: unknown = window.history.state;
  return stateSchema.safeParse(input).data;
}

export function dialogEntry() {
  return state()?.kurotechDialog;
}

export function currentEntry() {
  return nativeEntryKey() ?? state()?.kurotechOrigin;
}

export function pushDialogEntry() {
  // A demonstração também roda no celular pela rede local, sem HTTPS.
  const id = crypto.getRandomValues(new Uint32Array(3)).join("-");
  const key = nativeEntryKey();
  const origin = key ?? id;
  if (!key)
    window.history.replaceState(
      { ...window.history.state, kurotechOrigin: id },
      "",
    );
  // Avançar pode revisitar esta entrada sem reabrir a camada.
  const source = dialogEntry()?.source ?? key;
  window.history.pushState(
    {
      ...window.history.state,
      kurotechOrigin: undefined,
      kurotechDialog: { id, source },
    },
    "",
  );
  return { id, origin, closing: false };
}

export type DialogEntry = ReturnType<typeof pushDialogEntry>;

export function requestDialogClose(
  dialog: HTMLDialogElement | null,
  entry: DialogEntry | null,
) {
  if (!dialog?.open || entry?.closing) return;
  if (entry && dialogEntry()?.id === entry.id) {
    entry.closing = true;
    try {
      window.history.back();
      return;
    } catch {
      // Sem acesso ao histórico, o fechamento local continua disponível.
    }
  }
  dialog.close();
}
