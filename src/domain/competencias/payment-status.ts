import { parseMoney, sumCents, type Cents } from "@/domain/shared/money";

/** Status do pagamento do cliente na competência. Não é a liquidação da competência. */
export type PaymentStatus = "PENDING" | "PARTIAL" | "SETTLED";

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: "Pendente",
  PARTIAL: "Parcial",
  SETTLED: "Liquidado",
};

/**
 * Compara a soma já confirmada com a mensalidade da época da competência.
 * Zero fica Pendente. Abaixo da mensalidade fica Parcial. Igual ou acima fica Liquidado.
 */
export function paymentStatus(received: Cents, monthly: Cents): PaymentStatus {
  if (received <= 0) return "PENDING";
  if (received < monthly) return "PARTIAL";
  return "SETTLED";
}

/**
 * Retorna `true` quando o mês está atrasado.
 *
 * Critérios (plano 10-plano-antes-publicar.md, itens 3, 12 e 13):
 * - status é Pendente ou Parcial;
 * - `dueDate` não é nulo;
 * - `today` (string ISO `aaaa-mm-dd`, fuso Brasília) é **posterior** à data de vencimento;
 *   no próprio dia do vencimento o aviso ainda não aparece.
 * - cliente ativo: verificado pelo chamador antes de chamar esta função.
 *
 * `today` é fornecido pelo chamador (nunca calculado aqui) para garantir que
 * seja o dia civil de Brasília no momento da requisição, não pré-renderizado.
 */
export function isOverdue(
  status: PaymentStatus,
  dueDate: string | null,
  today: string,
): boolean {
  if (status === "SETTLED") return false;
  if (dueDate === null) return false;
  return today > dueDate;
}

/** Soma os recebimentos confirmados do cliente. Estornado fica de fora. */
export function confirmedReceiptCents(
  receipts: readonly { clientId: string; state: "CONFIRMED" | "REVERSED"; amount: string }[],
  clientId: string,
): Cents {
  return sumCents(
    receipts
      .filter((receipt) => receipt.clientId === clientId && receipt.state === "CONFIRMED")
      .map((receipt) => parseMoney(receipt.amount)),
  );
}
