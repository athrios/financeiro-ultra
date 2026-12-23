import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/form/breadcrumbs";
import { FlashAlert } from "@/components/form/flash-alert";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { guardPage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { formatCivilDate } from "@/domain/competencias/calendar";
import { reversalObligations } from "@/domain/competencias/division";
import {
  competencyHref,
  monthLabelOf,
  PREVIEW_ALERT,
  RECEIPTS_HREF,
  receiptFlashMessage,
  receiptHref,
  RECORDED_NOTE,
} from "@/domain/competencias/view";
import { formatMonthlyValue as money } from "@/domain/cadastros/client-view";
import { getReceiptDetail } from "@/server/competencias/competencias";

import { ShareList, sharesUneven } from "../../competencias/_components/share-list";
import { ReceiptStateBadge } from "../../competencias/_components/situation-badges";
import { ReverseDialog } from "../_components/reverse-dialog";

export const metadata: Metadata = { title: "Recebimento" };

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ReceiptPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ReceiptContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ReceiptContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const guard = await guardPage(RECEIPTS_HREF);
  if (!guard.allowed) return guard.node;

  const { id } = await params;
  const query = await searchParams;
  const canOperate = guard.role === "ADMINISTRATOR" || guard.role === "OPERATOR";
  const receipt = await getReceiptDetail(guard.supabase, id, canOperate);
  if (!receipt) notFound();

  const flash = receiptFlashMessage(query.aviso);
  const month = monthLabelOf(receipt.periodMonth);
  const recorded = receipt.hasAllocation;
  const preview = !recorded && receipt.state === "CONFIRMED";
  const shares = recorded ? receipt.shares : receipt.preview;
  const planned = recorded
    ? reversalObligations(
        receipt.receiverPartnerId ?? "",
        receipt.shares.map((share) => ({ partnerId: share.partnerId, amount: share.amount })),
      ).map((share) => ({
        debtorName: receipt.shares.find((row) => row.partnerId === share.partnerId)?.partnerName ?? "Sócio",
        amount: share.amount,
        creditorLabel: receipt.receiverLabel ?? "conta",
      }))
    : [];

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Recebimentos", href: RECEIPTS_HREF },
          { label: receipt.clientName },
        ]}
      />
      <p className="mb-2 text-sm">
        <Link href={competencyHref(receipt.competencyId)} className="underline-offset-4 hover:underline">{month}</Link>
      </p>
      {flash && <FlashAlert tone="success" message={flash} dismissHref={receiptHref(id)} />}
      <PageHeader
        title={receipt.clientName}
        meta={<ReceiptStateBadge state={receipt.state} />}
        actions={
          canOperate && receipt.state === "CONFIRMED" ? (
            <ReverseDialog
              clientName={receipt.clientName}
              receiptId={receipt.id}
              expectedUpdatedAt={receipt.updatedAt}
              recorded={recorded}
              obligations={planned}
            />
          ) : undefined
        }
      />

      <Card className="mb-4 max-w-3xl">
        <CardHeader>
          <CardTitle><h2>Dados</h2></CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          <p>Competência: <Link href={competencyHref(receipt.competencyId)} className="underline-offset-4 hover:underline">{month}</Link></p>
          <p>Cliente: <Link href={`/clientes/${receipt.clientId}`} className="underline-offset-4 hover:underline">{receipt.clientName}</Link></p>
          <p>Valor: <span className="tabular-nums">{formatMonthlyValue(receipt.amount)}</span></p>
          <p>Data: <span className="tabular-nums">{formatCivilDate(receipt.paidOn)}</span></p>
          {canOperate && receipt.receiverLabel && receipt.receiverPartnerId && (
            <p>
              Recebedor:{" "}
              <Link href={`/configuracoes/socios/${receipt.receiverPartnerId}/recebedores/${receipt.receiverId}`} className="underline-offset-4 hover:underline">
                {receipt.receiverLabel}
              </Link>
            </p>
          )}
        </CardContent>
      </Card>

      {preview && (
        <Card className="mb-4 max-w-3xl">
          <CardHeader>
            <CardTitle><h2>Prévia</h2></CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <Alert variant="info"><AlertDescription>{PREVIEW_ALERT}</AlertDescription></Alert>
            {shares.length === 0 ? <p>Nenhum sócio indicado ativo.</p> : <ShareList shares={shares} total={receipt.amount} uneven={sharesUneven(shares)} />}
          </CardContent>
        </Card>
      )}

      {recorded && (
        <Card className="mb-4 max-w-3xl">
          <CardHeader>
            <CardTitle><h2>Divisão gravada</h2></CardTitle>
          </CardHeader>
          <CardContent>
            <ShareList shares={receipt.shares} total={receipt.amount} uneven={sharesUneven(receipt.shares)} note={RECORDED_NOTE} />
          </CardContent>
        </Card>
      )}

      {canOperate && receipt.state === "REVERSED" && receipt.obligations.length > 0 && (
        <Card className="max-w-3xl">
          <CardHeader>
            <CardTitle><h2>Reembolso</h2></CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-1 text-sm">
              {receipt.obligations.map((row) => (
                <li key={row.debtorPartnerId}>
                  {row.debtorName} deve {money(row.amount)} à conta {row.creditorLabel}.
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}
