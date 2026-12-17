export const brasiliaTimeZone = "America/Sao_Paulo";

const brasiliaYear = new Intl.DateTimeFormat("pt-BR", {
  timeZone: brasiliaTimeZone,
  year: "numeric",
});

const brasiliaDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: brasiliaTimeZone,
  dateStyle: "short",
});

const brasiliaTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: brasiliaTimeZone,
  timeStyle: "short",
});

const brasiliaDateTime = new Intl.DateTimeFormat("pt-BR", {
  timeZone: brasiliaTimeZone,
  dateStyle: "short",
  timeStyle: "short",
});

const utcCalendarDate = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
});

function toDate(value: Date | string | number) {
  return value instanceof Date ? value : new Date(value);
}

export function formatBrasiliaYear(value: Date | string | number) {
  return brasiliaYear.format(toDate(value));
}

export function formatBrasiliaDateTime(value: Date | string | number) {
  return brasiliaDateTime.format(toDate(value));
}

export function formatBrasiliaDateAtTime(value: Date | string | number) {
  const date = toDate(value);
  return `${brasiliaDate.format(date)} às ${brasiliaTime.format(date)}`;
}

export function formatUtcCalendarDate(value: Date | string | number) {
  return utcCalendarDate.format(toDate(value));
}
