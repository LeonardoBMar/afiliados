import { brasiliaTimeZone } from "@/lib/format-date";
import { guidedRecoveryMs } from "../schemas";
const dayMs = 24 * 60 * 60 * 1_000;
export const individualRetentionMs = 30 * dayMs;
const aggregateRetentionMonths = 24;
const brasiliaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: brasiliaTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function brasiliaDay(timestamp: number) {
  const parts = brasiliaDate.formatToParts(timestamp);
  const year = Number(parts.find(({ type }) => type === "year")?.value);
  const month = Number(parts.find(({ type }) => type === "month")?.value);
  const day = Number(parts.find(({ type }) => type === "day")?.value);
  return Date.UTC(year, month - 1, day) / dayMs;
}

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
