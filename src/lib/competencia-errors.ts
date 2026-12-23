/**
 * Mensagens da competência e do recebimento.
 *
 * Ficam fora de `CADASTRO_HINTS`: aquele contrato é da CAD-001 e o teste confere a lista exata.
 * O hint é o que a função do banco devolve. O texto da tela é fixo, em português.
 */

import type { AppErrorCode, DatabaseErrorLike } from "@/lib/errors";

export const COMPETENCIA_HINTS = [
  "OPERATE_REQUIRED",
  "COMPETENCY_CLOSED",
  "DIVISION_ALREADY_RECORDED",
  "INVALID_AMOUNT",
  "AMOUNT_NOT_POSITIVE",
  "CLIENT_INACTIVE",
  "RECEIVER_INACTIVE",
  "PARTNER_INACTIVE",
  "PAID_ON_OUTSIDE_MONTH",
  "ALREADY_REVERSED",
  "NO_ACTIVE_PARTNER",
  "INVALID_DUE_DAY",
  "ALLOCATION_SUM",
  "ALLOCATION_SPREAD",
  "ALLOCATION_PARTNERS",
  "OBLIGATION_SUM",
  "ALLOCATION_OUTSIDE_ACT",
] as const;

export type CompetenciaHint = (typeof COMPETENCIA_HINTS)[number];

const HINTS = new Set<string>(COMPETENCIA_HINTS);

export function isCompetenciaHint(value: string | null | undefined): value is CompetenciaHint {
  return typeof value === "string" && HINTS.has(value);
}

interface Mapped {
  code: AppErrorCode;
  hint: CompetenciaHint;
  message: string;
  field?: string;
}

const AMOUNT_MESSAGE = "Informe um valor maior que zero.";
const DUE_DAY_MESSAGE = "Informe um dia de 1 a 31, ou deixe em branco.";
const NO_PARTNER_MESSAGE =
  "Não foi possível gravar a divisão. Há recebimento de cliente sem sócio indicado ativo. Nada foi gravado.";

const BY_HINT: Readonly<Record<CompetenciaHint, Omit<Mapped, "hint"> & { sqlstates: readonly string[] }>> = {
  OPERATE_REQUIRED: {
    sqlstates: ["42501"],
    code: "FORBIDDEN",
    message: "Você não tem permissão para fazer esta alteração.",
  },
  COMPETENCY_CLOSED: {
    sqlstates: ["P0001"],
    code: "RULE_VIOLATION",
    message: "Esta competência já não aceita lançamento.",
  },
  DIVISION_ALREADY_RECORDED: {
    sqlstates: ["P0001"],
    code: "RULE_VIOLATION",
    message: "A divisão deste mês já foi gravada.",
  },
  INVALID_AMOUNT: { sqlstates: ["22023"], code: "VALIDATION", message: AMOUNT_MESSAGE, field: "amount" },
  AMOUNT_NOT_POSITIVE: { sqlstates: ["22023"], code: "VALIDATION", message: AMOUNT_MESSAGE, field: "amount" },
  CLIENT_INACTIVE: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Este cliente está inativo.", field: "clientId" },
  RECEIVER_INACTIVE: {
    sqlstates: ["P0001"],
    code: "RULE_VIOLATION",
    message: "Este recebedor está inativo.",
    field: "receiverId",
  },
  PARTNER_INACTIVE: {
    sqlstates: ["P0001"],
    code: "RULE_VIOLATION",
    message: "O sócio deste recebedor está inativo.",
    field: "receiverId",
  },
  PAID_ON_OUTSIDE_MONTH: {
    sqlstates: ["22023"],
    code: "VALIDATION",
    message: "A data precisa cair no mês da competência.",
    field: "paidOn",
  },
  ALREADY_REVERSED: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Este recebimento já está estornado." },
  NO_ACTIVE_PARTNER: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: NO_PARTNER_MESSAGE },
  INVALID_DUE_DAY: { sqlstates: ["22023"], code: "VALIDATION", message: DUE_DAY_MESSAGE, field: "dueDay" },
  ALLOCATION_SUM: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Não foi possível gravar a divisão. Nada foi gravado." },
  ALLOCATION_SPREAD: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Não foi possível gravar a divisão. Nada foi gravado." },
  ALLOCATION_PARTNERS: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: NO_PARTNER_MESSAGE },
  OBLIGATION_SUM: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Não foi possível marcar o recebimento como estornado." },
  ALLOCATION_OUTSIDE_ACT: { sqlstates: ["P0001"], code: "RULE_VIOLATION", message: "Não foi possível gravar a divisão. Nada foi gravado." },
};

/** `null` quando o hint não é desta fronteira ou o SQLSTATE não combina. */
export function mapCompetenciaError(error: DatabaseErrorLike): Mapped | null {
  if (!isCompetenciaHint(error.hint)) return null;
  const spec = BY_HINT[error.hint];
  if (typeof error.code !== "string" || !spec.sqlstates.includes(error.code)) return null;
  const mapped: Mapped = { code: spec.code, hint: error.hint, message: spec.message };
  if (spec.field) mapped.field = spec.field;
  return mapped;
}
