import { describe, expect, it } from "vitest";
import {
  brasiliaTimeZone,
  formatBrasiliaDateAtTime,
  formatBrasiliaDateTime,
  formatBrasiliaYear,
  formatUtcCalendarDate,
} from "./format-date";

describe("format-date", () => {
  it("expõe o fuso canônico de Brasília", () => {
    expect(brasiliaTimeZone).toBe("America/Sao_Paulo");
  });

  it("formata o ano comercial no fuso de Brasília mesmo na virada UTC", () => {
    expect(formatBrasiliaYear("2027-01-01T01:30:00Z")).toBe("2026");
    expect(formatBrasiliaYear("2027-01-01T03:00:00Z")).toBe("2027");
  });

  it("formata instantes comerciais em Brasília nos dois formatos da interface", () => {
    const instant = "2026-12-13T14:30:00Z";
    expect(formatBrasiliaDateTime(instant)).toBe("13/12/2026, 11:30");
    expect(formatBrasiliaDateAtTime(instant)).toBe("13/12/2026 às 11:30");
  });

  it("formata datas de calendário em UTC sem deslocamento de fuso", () => {
    expect(formatUtcCalendarDate("2026-12-10")).toBe("10/12/2026");
  });
});
