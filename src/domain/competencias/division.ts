/**
 * Prévia e conjunto da divisão gravada.
 *
 * A prévia chama `splitEqually` e não é histórico. A chave provisória da
 * confirmação (o recebimento ainda não tem id) é descartada. Na consulta,
 * a chave é o id do recebimento. O ato grava no banco e ignora estes valores.
 */

import { splitEqually } from "@/domain/shared/equal-split";
import { parseMoney, toMoneyString, type Cents } from "@/domain/shared/money";

export const PREVIEW_TIE_BREAK = "preview";

export interface MoneyShare {
  partnerId: string;
  /** Texto decimal `numeric(14,2)`, inclusive `0.00`. */
  amount: string;
}

export interface DivisionCandidate {
  state: "CONFIRMED" | "REVERSED";
  hasAllocation: boolean;
}

function positiveMoney(amount: string): Cents {
  const cents = parseMoney(amount);
  if (cents <= 0) throw new RangeError("A divisão igual exige valor maior que zero.");
  return cents;
}

/** Parcelas 1/n. A ordem de `partnerIds` é a ordem de exibição, não a do desempate. */
export function previewEqualShares(amount: string, partnerIds: readonly string[], tieBreakKey: string): MoneyShare[] {
  const total = positiveMoney(amount);
  const shares = splitEqually(total, partnerIds, tieBreakKey);
  return partnerIds.map((partnerId) => ({
    partnerId,
    amount: toMoneyString(shares.get(partnerId) as Cents),
  }));
}

export function sharesDifferByAtMostOneCent(shares: readonly MoneyShare[]): boolean {
  if (shares.length === 0) return true;
  const cents = shares.map((share) => parseMoney(share.amount));
  return Math.max(...cents) - Math.min(...cents) <= 1;
}

/**
 * Recebimentos que o ato inclui: confirmados e ainda sem parcela.
 * Estornado fica de fora. Quem já tem parcela fica de fora.
 */
export function receiptsInDivision<T extends DivisionCandidate>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.state === "CONFIRMED" && !row.hasAllocation);
}

export interface ReversalShareInput {
  partnerId: string;
  amount: string;
}

/**
 * Quem deve à conta depois da divisão gravada.
 * Parcela zero não vira obrigação. O sócio dono da conta não deve a própria parcela a si.
 */
export function reversalObligations(
  receiverPartnerId: string,
  allocations: readonly ReversalShareInput[],
): ReversalShareInput[] {
  return allocations.filter((share) => parseMoney(share.amount) > 0 && share.partnerId !== receiverPartnerId);
}
