import { z } from "zod";

const navigationSchema = z.object({
  currentEntry: z.object({ key: z.string().min(1) }),
});

export function nativeEntryKey() {
  // A chave continua associada à entrada quando o App Router reescreve history.state.
  const navigation: unknown = Reflect.get(window, "navigation");
  return navigationSchema.safeParse(navigation).data?.currentEntry.key;
}

const stateSchema = z.object({
  kurotechOrigin: z.uuidv4().optional(),
  kurotechDialog: z
    .object({
      id: z.uuidv4(),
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
  const id = crypto.randomUUID();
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
  return { id, origin };
}
