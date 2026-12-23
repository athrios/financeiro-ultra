/**
 * Endereços, rótulos e leitura da URL desta fronteira.
 * Sem regra de atraso e sem frase para o dia que não cabe no mês.
 */

import { formatMonthLabel, parsePeriodMonth, type CivilMonth } from "./calendar";

export const COMPETENCIES_HREF = "/competencias";
export const RECEIPTS_HREF = "/recebimentos";

export const COMPETENCIES_DESCRIPTION = "Meses já abertos, lançamento de recebimentos e a divisão gravada.";

export const PREVIEW_ALERT =
  "Isto não é a divisão gravada. O servidor recalcula ao confirmar e não grava estas parcelas. Se os sócios do cliente mudarem antes de gravar a divisão, os valores gravados podem ser outros.";

export const RECORDED_NOTE = "Estes valores não mudam se os sócios do cliente forem trocados depois.";

export const CENT_NOTE = "A diferença entre as parcelas é de no máximo 1 centavo.";

export const REVERSAL_NOTE =
  "A divisão gravada não muda. Isto registra a dívida. Não confirma pagamento e não movimenta dinheiro.";

export const RECORD_CONSEQUENCE =
  "Depois de gravar, a divisão não pode ser reescrita e esta competência não aceita outro lançamento nem um segundo ato. A marca Estornado continua disponível.";

export function competencyHref(id: string): string {
  return `${COMPETENCIES_HREF}/${encodeURIComponent(id)}`;
}

export function receiptHref(id: string): string {
  return `${RECEIPTS_HREF}/${encodeURIComponent(id)}`;
}

export function newReceiptHref(competencyId?: string | null): string {
  if (!competencyId) return `${RECEIPTS_HREF}/novo`;
  return `${RECEIPTS_HREF}/novo?competencia=${encodeURIComponent(competencyId)}`;
}

export function receiptsListHref(month: string, state: ReceiptStateFilter): string {
  const params = new URLSearchParams();
  params.set("mes", month);
  if (state !== "ALL") params.set("situacao", state === "CONFIRMED" ? "confirmados" : "estornados");
  return `${RECEIPTS_HREF}?${params.toString()}`;
}

export type ReceiptStateFilter = "ALL" | "CONFIRMED" | "REVERSED";

export type DivisionLabel = "Prévia" | "Divisão gravada" | "Não entra na divisão";

export function divisionLabel(state: "CONFIRMED" | "REVERSED", hasAllocation: boolean): DivisionLabel {
  if (hasAllocation) return "Divisão gravada";
  if (state === "REVERSED") return "Não entra na divisão";
  return "Prévia";
}

export function monthLabelOf(periodMonth: string): string {
  const month = parsePeriodMonth(periodMonth.slice(0, 10));
  return month ? formatMonthLabel(month) : periodMonth;
}

export function civilMonthFromPeriod(periodMonth: string): CivilMonth | null {
  return parsePeriodMonth(periodMonth.slice(0, 10));
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseReceiptStateFilter(value: string | string[] | undefined): ReceiptStateFilter {
  const text = first(value);
  if (text === "confirmados") return "CONFIRMED";
  if (text === "estornados") return "REVERSED";
  return "ALL";
}

/** `aaaa-mm-01` da URL, ou `null` para o mês corrente. */
export function parseMonthParam(value: string | string[] | undefined): string | null {
  const text = first(value);
  if (!text || !parsePeriodMonth(text)) return null;
  return text;
}

export function parseCompetencyParam(value: string | string[] | undefined): string | null {
  const text = first(value)?.trim() ?? "";
  return /^[0-9a-f-]{36}$/i.test(text) ? text : null;
}

export function receiptFlashMessage(value: string | string[] | undefined): string | null {
  const text = first(value);
  if (text === "confirmado") return "Recebimento confirmado.";
  if (text === "estornado") return "Recebimento marcado como estornado.";
  return null;
}

export function competencyFlashMessage(value: string | string[] | undefined): string | null {
  return first(value) === "gravada" ? "Divisão gravada." : null;
}
