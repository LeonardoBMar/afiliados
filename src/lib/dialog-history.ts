import { z } from "zod";

const navigationSchema = z.object({
  currentEntry: z.object({ key: z.string().min(1) }),
});

export function nativeEntryKey() {
  // A chave continua associada à entrada quando o App Router reescreve history.state.
  const navigation: unknown = Reflect.get(window, "navigation");
  return navigationSchema.safeParse(navigation).data?.currentEntry.key;
}

export const dialogHistoryKey = "kurotechDialog";

export function isDialogEntry() {
  return typeof window.history.state?.[dialogHistoryKey] === "string";
}
