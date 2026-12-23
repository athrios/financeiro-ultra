import { AlertCircle, CalendarDays, CircleCheck, CircleDashed, CircleMinus, Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { PAYMENT_STATUS_LABEL, type PaymentStatus } from "@/domain/competencias/payment-status";

export function MonthCurrentBadge() {
  return (
    <Badge variant="info">
      <CalendarDays aria-hidden="true" />
      Mês corrente
    </Badge>
  );
}

export function CompetencyStateBadge({ recorded }: { recorded: boolean }) {
  return recorded ? (
    <Badge variant="outline">
      <Lock aria-hidden="true" />
      Divisão gravada
    </Badge>
  ) : (
    <Badge variant="info">
      <CalendarDays aria-hidden="true" />
      Aberta
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  if (status === "SETTLED") {
    return (
      <Badge variant="success">
        <CircleCheck aria-hidden="true" />
        {PAYMENT_STATUS_LABEL.SETTLED}
      </Badge>
    );
  }
  if (status === "PARTIAL") {
    return (
      <Badge variant="warning">
        <CircleMinus aria-hidden="true" />
        {PAYMENT_STATUS_LABEL.PARTIAL}
      </Badge>
    );
  }
  return (
    <Badge variant="outline">
      <CircleDashed aria-hidden="true" />
      {PAYMENT_STATUS_LABEL.PENDING}
    </Badge>
  );
}

/**
 * Selo de atraso (mudança 2, 23/12/2026).
 * Renderizado apenas quando `isOverdue()` retorna `true` e o cliente está ativo.
 * Sempre aparece ao lado do `PaymentStatusBadge`, nunca sozinho.
 */
export function OverdueBadge() {
  return (
    <Badge variant="destructive">
      <AlertCircle aria-hidden="true" />
      Atrasado
    </Badge>
  );
}

export function ReceiptStateBadge({ state }: { state: "CONFIRMED" | "REVERSED" }) {
  return state === "CONFIRMED" ? (
    <Badge variant="success">
      <CircleCheck aria-hidden="true" />
      Confirmado
    </Badge>
  ) : (
    <Badge variant="outline">
      <CircleMinus aria-hidden="true" />
      Estornado
    </Badge>
  );
}
