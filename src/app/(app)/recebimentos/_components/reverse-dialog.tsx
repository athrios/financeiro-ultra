"use client";

import { useState } from "react";
import { useActionState } from "react";

import { ConfirmActionDialog } from "@/components/form/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { REVERSAL_NOTE } from "@/domain/competencias/view";

import { markReceiptReversedAction, type ReceiptFormState } from "../actions";

interface ObligationLine {
  debtorName: string;
  amount: string;
  creditorLabel: string;
}

const IDLE: ReceiptFormState = { status: "idle" };

export function ReverseDialog({
  clientName,
  receiptId,
  expectedUpdatedAt,
  recorded,
  obligations,
}: {
  clientName: string;
  receiptId: string;
  expectedUpdatedAt: string;
  recorded: boolean;
  obligations: readonly ObligationLine[];
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(markReceiptReversedAction, IDLE);
  const already = state.status === "error" && state.hint === "ALREADY_REVERSED";
  const stale = state.status === "error" && state.hint === "STALE_VERSION";

  return (
    <>
      <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => setOpen(true)}>
        Marcar como estornado
      </Button>
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={`Marcar como estornado o recebimento de ${clientName}?`}
        description={
          recorded
            ? REVERSAL_NOTE
            : "O recebimento continua na lista, com a marca Estornado. Não surge outro lançamento nem valor negativo. O estorno do dinheiro fica fora do sistema. Este recebimento não entra na divisão."
        }
        formAction={action}
        pending={pending}
        confirmLabel="Marcar como estornado"
        pendingLabel="Marcando…"
        pendingAnnouncement="Marcando o recebimento, aguarde"
        reason={reason}
        onReasonChange={setReason}
        error={
          state.status === "error" ? (
            <p role="alert">{already ? "Este recebimento já está estornado." : stale ? "Este recebimento foi alterado por outra pessoa. Recarregue os dados antes de continuar." : state.status === "error" ? state.message : ""}</p>
          ) : undefined
        }
        hiddenFields={
          <>
            <input type="hidden" name="receiptId" value={receiptId} />
            <input type="hidden" name="expectedUpdatedAt" value={expectedUpdatedAt} />
          </>
        }
      >
        {recorded && (
          <div className="grid gap-2 text-sm">
            <h3 className="font-medium">Quem deve à conta</h3>
            {obligations.length === 0 ? (
              <p>Nenhuma obrigação será gravada. A divisão gravada não muda.</p>
            ) : (
              <ul className="grid gap-1">
                {obligations.map((row) => (
                  <li key={`${row.debtorName}-${row.amount}`}>
                    {row.debtorName} deve {formatMonthlyValue(row.amount)} à conta {row.creditorLabel}.
                  </li>
                ))}
              </ul>
            )}
            <p>{REVERSAL_NOTE}</p>
          </div>
        )}
        {already ? null : null}
      </ConfirmActionDialog>
    </>
  );
}
