/**
 * Mês civil e horizonte de competências em `America/Sao_Paulo`.
 *
 * O corte não usa o fuso da máquina nem `Date#getMonth` (que segue o ambiente).
 * Dia 29, 30 ou 31 que não cabe no mês vira o último dia do mês (mudança 3,
 * 23/12/2026). O inteiro gravado em `clients.due_day` não é alterado.
 */

export const CIVIL_TIME_ZONE = "America/Sao_Paulo";

/** Do mês corrente até o mesmo mês dois anos à frente, inclusive. */
export const HORIZON_MONTHS_AHEAD = 24;

export interface CivilMonth {
  year: number;
  /** 1 a 12. */
  month: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function part(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  const value = parts.find((item) => item.type === type)?.value;
  if (!value) throw new RangeError(`Instante sem ${type} em ${CIVIL_TIME_ZONE}.`);
  return Number(value);
}

/** Ano, mês e dia civis do instante em Brasília. */
export function civilDateParts(instant: Date): { year: number; month: number; day: number } {
  if (Number.isNaN(instant.getTime())) throw new RangeError("Instante inválido.");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CIVIL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  return { year: part(parts, "year"), month: part(parts, "month"), day: part(parts, "day") };
}

export function civilMonthOf(instant: Date): CivilMonth {
  const { year, month } = civilDateParts(instant);
  return { year, month };
}

export function addMonths(month: CivilMonth, count: number): CivilMonth {
  const index = month.year * 12 + (month.month - 1) + count;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Mês corrente inclusive até +24 meses inclusive. Não inclui mês passado. */
export function horizonMonths(instant: Date): CivilMonth[] {
  const start = civilMonthOf(instant);
  const months: CivilMonth[] = [];
  for (let offset = 0; offset <= HORIZON_MONTHS_AHEAD; offset += 1) {
    months.push(addMonths(start, offset));
  }
  return months;
}

/** Primeiro dia do mês, `aaaa-mm-01`. */
export function periodMonthIso(month: CivilMonth): string {
  return `${String(month.year).padStart(4, "0")}-${String(month.month).padStart(2, "0")}-01`;
}

export function parsePeriodMonth(iso: string): CivilMonth | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day !== 1) return null;
  return { year, month };
}

export function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** `true` quando `aaaa-mm-dd` é um dia real daquele mês civil. */
export function isCivilDate(iso: string): boolean {
  const match = ISO_DATE.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= lastDayOfMonth(year, month);
}

/** A data civil pertence ao `period_month` da competência. Um `date` não tem hora. */
export function dateBelongsToMonth(isoDate: string, period: CivilMonth): boolean {
  if (!isCivilDate(isoDate)) return false;
  const match = ISO_DATE.exec(isoDate);
  if (!match) return false;
  return Number(match[1]) === period.year && Number(match[2]) === period.month;
}

/**
 * Data de vencimento na competência.
 * - dia nulo: não há data;
 * - dia cabe no mês: `aaaa-mm-dd`;
 * - dia não cabe no mês: último dia do mês (`aaaa-mm-último`). O inteiro gravado
 *   em `clients.due_day` não é alterado — só a data calculada usa o ajuste.
 */
export function dueDateInMonth(dueDay: number | null, period: CivilMonth): string | null {
  if (dueDay === null) return null;
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) return null;
  const last = lastDayOfMonth(period.year, period.month);
  const day = Math.min(dueDay, last);
  return `${String(period.year).padStart(4, "0")}-${String(period.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** `aaaa-mm-dd` → `dd/mm/aaaa`. Não passa por formatador de instante. */
export function formatCivilDate(isoDate: string): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match || !isCivilDate(isoDate)) return "";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/** "Dezembro de 2026". O nome sai de um calendário UTC para não depender do fuso da máquina. */
export function formatMonthLabel(month: CivilMonth): string {
  const label = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(month.year, month.month - 1, 1)));
  return label.charAt(0).toLocaleUpperCase("pt-BR") + label.slice(1);
}
