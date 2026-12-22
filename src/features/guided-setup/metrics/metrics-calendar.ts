import { dayMs } from "@/lib/format-date";
import { guidedRecoveryMs } from "../schemas";
export { brasiliaDay } from "@/lib/format-date";
export const individualRetentionMs = 30 * dayMs;
const aggregateRetentionMonths = 24;
export function expirationDay(day: number) {
  const date = new Date(day * dayMs);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + aggregateRetentionMonths;
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return (
    Date.UTC(year, month, Math.min(date.getUTCDate(), lastDayOfMonth)) / dayMs
  );
}

export function canRecover(startedAt: number, now: number) {
  return now - startedAt < guidedRecoveryMs;
}
