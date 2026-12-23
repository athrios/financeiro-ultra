import { describe, expect, it } from "vitest";

import {
  addMonths,
  civilMonthOf,
  dateBelongsToMonth,
  dueDateInMonth,
  formatCivilDate,
  formatMonthLabel,
  horizonMonths,
  periodMonthIso,
} from "./calendar";

describe("mês civil em America/Sao_Paulo", () => {
  it("um instante que em UTC já é o dia seguinte continua no dia anterior de Brasília", () => {
    // 2026-01-01 02:30 UTC = 2025-12-31 23:30 em Brasília (UTC−3, sem horário de verão).
    const instant = new Date("2026-01-01T02:30:00.000Z");
    expect(civilMonthOf(instant)).toEqual({ year: 2025, month: 12 });
    expect(periodMonthIso(civilMonthOf(instant))).toBe("2025-12-01");
  });

  it("não usa o fuso da máquina: o mesmo instante perto da meia-noite de Brasília cai em janeiro", () => {
    // 2026-01-01 03:00 UTC = 2026-01-01 00:00 em Brasília.
    expect(civilMonthOf(new Date("2026-01-01T03:00:00.000Z"))).toEqual({ year: 2026, month: 1 });
  });

  it("em dezembro de 2026 o horizonte vai de dezembro de 2026 a dezembro de 2028, inclusive", () => {
    const months = horizonMonths(new Date("2026-12-15T15:00:00.000Z"));
    expect(months).toHaveLength(25);
    expect(periodMonthIso(months[0])).toBe("2026-12-01");
    expect(periodMonthIso(months[24])).toBe("2028-12-01");
    expect(months.some((month) => month.year === 2026 && month.month === 11)).toBe(false);
  });

  it("soma 24 meses sem perder o mês de origem", () => {
    expect(addMonths({ year: 2026, month: 12 }, 24)).toEqual({ year: 2028, month: 12 });
  });
});

describe("data civil e vencimento", () => {
  const december = { year: 2026, month: 12 };

  it("aceita o dia dentro do mês da competência e recusa outro mês", () => {
    expect(dateBelongsToMonth("2026-12-31", december)).toBe(true);
    expect(dateBelongsToMonth("2026-11-30", december)).toBe(false);
    expect(dateBelongsToMonth("2026-02-31", { year: 2026, month: 2 })).toBe(false);
  });

  it("mostra a data quando o dia cabe; quando não cabe, usa o último dia do mês (mudança 3)", () => {
    expect(dueDateInMonth(15, december)).toBe("2026-12-15");
    expect(dueDateInMonth(31, december)).toBe("2026-12-31");
    expect(dueDateInMonth(31, { year: 2026, month: 2 })).toBe("2026-02-28");
    expect(dueDateInMonth(30, { year: 2027, month: 2 })).toBe("2027-02-28");
    expect(dueDateInMonth(29, { year: 2027, month: 2 })).toBe("2027-02-28");
    expect(dueDateInMonth(29, { year: 2028, month: 2 })).toBe("2028-02-29");
    expect(dueDateInMonth(31, { year: 2027, month: 4 })).toBe("2027-04-30");
    expect(dueDateInMonth(null, december)).toBeNull();
    expect(formatCivilDate("2026-12-15")).toBe("15/12/2026");
  });

  it("nomeia o mês em português", () => {
    expect(formatMonthLabel({ year: 2026, month: 12 })).toBe("Dezembro de 2026");
  });
});
