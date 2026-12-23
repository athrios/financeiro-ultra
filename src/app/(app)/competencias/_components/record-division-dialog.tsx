"use client";

import { useState } from "react";
import { useActionState } from "react";

import { ConfirmActionDialog } from "@/components/form/confirm-dialog";
import { Button } from "@/components/ui/button";
import { formatCivilDate } from "@/domain/competencias/calendar";
import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { RECORD_CONSEQUENCE } from "@/domain/competencias/view";

import { recordDivisionAction, type DivisionFormState } from "../actions";
import { ShareList, sharesUneven, type ShareLine } from "./share-list";

interface Line {
  id: string;
  clientName: string;
  amount: string;
  paidOn: string;
  shares: ShareLine[];
}

const IDLE: DivisionFormState = { status: "idle" };

export function RecordDivisionDialog({
  month,
  competencyId,
  lines,
  excluded,
}: {
  month: string;
  competencyId: string;
  lines: readonly Line[];
  excluded: readonly { clientName: string; amount: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(recordDivisionAction, IDLE);

  return (
    <>
      <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => setOpen(true)}>
        Gravar a divisão
      </Button>
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={`Gravar a divisão de ${month}?`}
        description="Confira o que será gravado. O servidor recalcula ao confirmar. A tela não envia estes valores."
        formAction={action}
        pending={pending}
        confirmLabel="Gravar a divisão"
        pendingLabel="Gravando…"
        pendingAnnouncement="Gravando a divisão, aguarde"
        reason={reason}
        onReasonChange={setReason}
        error={state.status === "error" ? <p role="alert">{state.message}</p> : undefined}
        hiddenFields={<input type="hidden" name="competencyId" value={competencyId} />}
      >
        <div className="grid gap-3 text-sm">
          <h3 className="font-medium">O que será gravado</h3>
          {lines.length === 0 ? (
            <p>Nenhum recebimento confirmado entra nesta divisão. Confirmar grava o instante, e a competência deixa de aceitar lançamento e um segundo ato.</p>
          ) : (
            lines.map((line) => (
              <div key={line.id} className="grid gap-1">
                <p>
                  {line.clientName} · <span className="tabular-nums">{formatMonthlyValue(line.amount)}</span> · {formatCivilDate(line.paidOn)}
                </p>
                <ShareList shares={line.shares} total={line.amount} uneven={sharesUneven(line.shares)} />
              </div>
            ))
          )}
          {excluded.length > 0 && (
            <div>
              <h3 className="font-medium">Não entram</h3>
              <ul>
                {excluded.map((row) => (
                  <li key={`${row.clientName}-${row.amount}`}>
                    {row.clientName} · <span className="tabular-nums">{formatMonthlyValue(row.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p>{RECORD_CONSEQUENCE}</p>
        </div>
      </ConfirmActionDialog>
    </>
  );
}
