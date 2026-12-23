"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useActionState } from "react";

import { ConfirmActionDialog } from "@/components/form/confirm-dialog";
import { FieldError } from "@/components/form/field-error";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { dateBelongsToMonth, dueDateInMonth, formatCivilDate, parsePeriodMonth } from "@/domain/competencias/calendar";
import { monthLabelOf, PREVIEW_ALERT } from "@/domain/competencias/view";
import { parseMoneyInput } from "@/domain/shared/money-input";
import type { LaunchOptions } from "@/server/competencias/competencias";

import { confirmReceiptAction, previewReceiptAction, type PreviewState, type ReceiptFormState } from "../actions";
import { ShareList, sharesUneven } from "../../competencias/_components/share-list";

const IDLE: ReceiptFormState = { status: "idle" };

export function ReceiptForm({
  options,
  initialCompetencyId,
  isAdmin,
}: {
  options: LaunchOptions;
  initialCompetencyId: string | null;
  isAdmin: boolean;
}) {
  const open = options.openCompetencies;
  const initial = open.find((row) => row.id === initialCompetencyId)?.id ?? open[0]?.id ?? "";
  const [competencyId, setCompetencyId] = useState(initial);
  const [clientId, setClientId] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState("");
  const [reason, setReason] = useState("");
  const [openDialog, setOpenDialog] = useState(false);
  const [preview, setPreview] = useState<PreviewState>({ status: "idle" });
  const [previewing, startPreview] = useTransition();
  const [state, action, pending] = useActionState(confirmReceiptAction, IDLE);

  const competency = open.find((row) => row.id === competencyId);
  const month = competency ? monthLabelOf(competency.periodMonth) : "";
  const period = competency ? parsePeriodMonth(competency.periodMonth.slice(0, 10)) : null;
  const client = options.clients.find((row) => row.id === clientId);
  const receiver = options.receivers.find((row) => row.id === receiverId);
  const money = parseMoneyInput(amount);
  const amountOk = money.ok && money.cents > 0;
  const dateOk = period !== null && dateBelongsToMonth(paidOn, period);
  const dateError = paidOn !== "" && period && !dateBelongsToMonth(paidOn, period) ? `A data precisa cair em ${month}.` : null;
  const dueDate = client && period ? dueDateInMonth(client.dueDay, period) : null;

  function askPreview(nextClient = clientId, nextAmount = amount) {
    const parsed = parseMoneyInput(nextAmount);
    if (!parsed.ok || parsed.cents <= 0 || nextClient === "") {
      setPreview({ status: "idle" });
      return;
    }
    const data = new FormData();
    data.set("clientId", nextClient);
    data.set("amount", nextAmount);
    startPreview(async () => {
      setPreview(await previewReceiptAction({ status: "idle" }, data));
    });
  }

  const canConfirm = amountOk && dateOk && clientId !== "" && receiverId !== "" && competencyId !== "" && preview.status === "ok" && !previewing;

  return (
    <>
      <form
        className="grid max-w-2xl gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canConfirm) setOpenDialog(true);
        }}
      >
      {options.clients.length === 0 && (
        <p>
          Nenhum cliente ativo.
          {isAdmin && (
            <>
              {" "}
              <Link href="/clientes" className="underline-offset-4 hover:underline">Ir para Clientes</Link>
            </>
          )}
        </p>
      )}
      {options.receivers.length === 0 && (
        <p>
          Nenhum recebedor ativo de sócio ativo.
          {isAdmin && (
            <>
              {" "}
              <Link href="/configuracoes/socios" className="underline-offset-4 hover:underline">Ir para Sócios</Link>
            </>
          )}
        </p>
      )}

      <div className="grid gap-2">
        <Label htmlFor="competencia">Competência</Label>
        <select id="competencia" name="competencyId" value={competencyId} onChange={(event) => setCompetencyId(event.target.value)} className="h-11 rounded-lg border bg-transparent px-2 md:h-9">
          {open.map((row) => (
            <option key={row.id} value={row.id}>{monthLabelOf(row.periodMonth)}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="cliente">Cliente</Label>
        <select
          id="cliente"
          name="clientId"
          value={clientId}
          onChange={(event) => {
            setClientId(event.target.value);
            askPreview(event.target.value, amount);
          }}
          className="h-11 rounded-lg border bg-transparent px-2 md:h-9"
          aria-describedby="cliente-ajuda"
        >
          <option value="">Selecione</option>
          {options.clients.map((row) => (
            <option key={row.id} value={row.id}>{row.legalName}</option>
          ))}
        </select>
        <p id="cliente-ajuda" className="text-xs text-muted-foreground">Somente clientes ativos.</p>
        {client && (
          <p className="text-sm">
            Mensalidade padrão: <span className="tabular-nums">{formatMonthlyValue(client.monthlyValue)}</span>
            {" · "}
            Dia de vencimento: {client.dueDay === null ? "Não informado" : client.dueDay}
            {dueDate ? <span className="tabular-nums"> ({formatCivilDate(dueDate)})</span> : null}
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="valor">Valor (R$)</Label>
        <Input
          id="valor"
          name="amount"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          onBlur={() => askPreview()}
          className="h-11 md:h-9"
          aria-describedby="valor-ajuda"
          autoComplete="off"
        />
        <p id="valor-ajuda" className="text-xs text-muted-foreground">Pode ser diferente da mensalidade padrão. Outro recebimento do mesmo cliente é outro lançamento.</p>
        {state.status === "error" && state.field === "amount" && <FieldError id="valor-erro">{state.message}</FieldError>}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="data">Data do pagamento</Label>
        <Input id="data" name="paidOn" type="date" value={paidOn} onChange={(event) => setPaidOn(event.target.value)} className="h-11 md:h-9" aria-describedby="data-ajuda" />
        <p id="data-ajuda" className="text-xs text-muted-foreground">Dia do mês de {month}. Sem hora.</p>
        {dateError && <FieldError id="data-erro">{dateError}</FieldError>}
        {state.status === "error" && state.field === "paidOn" && <FieldError id="data-servidor">{state.message}</FieldError>}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="recebedor">Recebedor</Label>
        <select id="recebedor" name="receiverId" value={receiverId} onChange={(event) => setReceiverId(event.target.value)} className="h-11 rounded-lg border bg-transparent px-2 md:h-9" aria-describedby="recebedor-ajuda">
          <option value="">Selecione</option>
          {options.receivers.map((row) => (
            <option key={row.id} value={row.id}>{row.label}</option>
          ))}
        </select>
        <p id="recebedor-ajuda" className="text-xs text-muted-foreground">A conta que recebeu. Não precisa ser um sócio indicado no cliente.</p>
      </div>

      {amountOk && client && (
        <section aria-labelledby="previa-titulo" className="grid gap-2 rounded-lg border p-3">
          <h2 id="previa-titulo" className="text-base font-medium">Prévia</h2>
          <Alert variant="info">
            <AlertDescription>{PREVIEW_ALERT}</AlertDescription>
          </Alert>
          <div role="status">
            {previewing && <p>Calculando a prévia…</p>}
            {!previewing && preview.status === "error" && <p>Não foi possível calcular a prévia.</p>}
            {!previewing && preview.status === "ok" && preview.shares.length === 0 && <p>Nenhum sócio indicado ativo.</p>}
            {!previewing && preview.status === "ok" && preview.shares.length > 0 && (
              <ShareList shares={preview.shares} total={money.ok ? money.decimal : "0.00"} uneven={sharesUneven(preview.shares)} />
            )}
          </div>
        </section>
      )}

        <Button type="submit" className="h-11 w-fit md:h-9" disabled={!canConfirm || pending}>
          Confirmar recebimento
        </Button>
      </form>

      <ConfirmActionDialog
        open={openDialog}
        onOpenChange={setOpenDialog}
        title="Confirmar recebimento?"
        description="As parcelas da prévia não serão gravadas."
        formAction={action}
        pending={pending}
        confirmLabel="Confirmar recebimento"
        pendingLabel="Confirmando…"
        pendingAnnouncement="Confirmando o recebimento, aguarde"
        reason={reason}
        onReasonChange={setReason}
        error={state.status === "error" && !state.field ? <p role="alert">{state.message}</p> : undefined}
        hiddenFields={
          <>
            <input type="hidden" name="competencyId" value={competencyId} />
            <input type="hidden" name="clientId" value={clientId} />
            <input type="hidden" name="receiverId" value={receiverId} />
            <input type="hidden" name="amount" value={amount} />
            <input type="hidden" name="paidOn" value={paidOn} />
          </>
        }
      >
        <div className="grid gap-2 text-sm">
          <h3 className="font-medium">Prévia</h3>
          <p>{PREVIEW_ALERT}</p>
          <p>{month}</p>
          <p>{client?.legalName}</p>
          <p className="tabular-nums">{money.ok ? formatMonthlyValue(money.decimal) : ""}</p>
          <p className="tabular-nums">{formatCivilDate(paidOn)}</p>
          <p>{receiver?.label}</p>
          {preview.status === "ok" && <ShareList shares={preview.shares} total={money.ok ? money.decimal : "0.00"} uneven={preview.uneven} />}
        </div>
      </ConfirmActionDialog>
    </>
  );
}
