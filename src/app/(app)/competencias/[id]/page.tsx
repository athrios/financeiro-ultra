import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/form/breadcrumbs";
import { FlashAlert } from "@/components/form/flash-alert";
import { guardPage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import { clientDetailHref } from "@/domain/cadastros/client-view";
import { civilDateParts, formatCivilDate } from "@/domain/competencias/calendar";
import { previewEqualShares, receiptsInDivision } from "@/domain/competencias/division";
import { confirmedReceiptCents, isOverdue, paymentStatus } from "@/domain/competencias/payment-status";
import { parseMoney } from "@/domain/shared/money";
import {
  COMPETENCIES_HREF,
  competencyFlashMessage,
  competencyHref,
  monthLabelOf,
  newReceiptHref,
} from "@/domain/competencias/view";
import { listCompetencies, listDueDates, listReceipts } from "@/server/competencias/competencias";

import { CompetencyStateBadge, OverdueBadge, PaymentStatusBadge } from "../_components/situation-badges";
import { RecordDivisionDialog } from "../_components/record-division-dialog";
import { ReceiptTable } from "../../recebimentos/_components/receipt-table";

export const metadata: Metadata = { title: "Competência" };

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CompetencyPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <CompetencyContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CompetencyContent({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const guard = await guardPage(COMPETENCIES_HREF);
  if (!guard.allowed) return guard.node;

  const { id } = await params;
  const query = await searchParams;
  const rows = await listCompetencies(guard.supabase);
  const competency = rows.find((row) => row.id === id);
  if (!competency) notFound();

  const open = competency.divisionRecordedAt === null;
  const canOperate = guard.role === "ADMINISTRATOR" || guard.role === "OPERATOR";
  const showReceiver = canOperate;
  const month = monthLabelOf(competency.periodMonth);
  const receipts = await listReceipts(guard.supabase, { competencyId: id, includeReceiver: showReceiver });
  const dueDates = await listDueDates(guard.supabase, competency.periodMonth);
  // today em Brasília, calculado na hora da requisição (não pré-renderizado).
  // O componente já é dinâmico por depender de sessão e banco.
  const { year, month: mo, day } = civilDateParts(new Date());
  const todayIso = `${String(year).padStart(4, "0")}-${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const flash = competencyFlashMessage(query.aviso);

  const entering = receiptsInDivision(receipts);
  const divisionLines = await divisionLinesOf(guard.supabase, entering);

  return (
    <>
      <Breadcrumbs items={[{ label: "Competências", href: COMPETENCIES_HREF }, { label: month }]} />
      {flash && <FlashAlert tone="success" message={flash} dismissHref={competencyHref(id)} />}
      <PageHeader
        title={month}
        meta={<CompetencyStateBadge recorded={!open} />}
        actions={
          <>
            {canOperate && open && (
              <Link href={newReceiptHref(id)} className={cn(buttonVariants(), "h-11 md:h-9")}>
                Lançar recebimento
              </Link>
            )}
            {canOperate && !open && (
              <span className="text-sm text-muted-foreground">Esta competência já não aceita lançamento.</span>
            )}
            {guard.role === "ADMINISTRATOR" && open && (
              <RecordDivisionDialog month={month} competencyId={id} lines={divisionLines} excluded={receipts.filter((row) => row.state === "REVERSED" && !row.hasAllocation).map((row) => ({ clientName: row.clientName, amount: row.amount }))} />
            )}
          </>
        }
      />
      <p className="mb-4 text-sm">
        {open
          ? "Aceita lançamento."
          : `Divisão gravada em ${formatDateTime(competency.divisionRecordedAt)}. Não aceita lançamento novo.`}
      </p>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle><h2>Vencimento</h2></CardTitle>
        </CardHeader>
        <CardContent>
          {dueDates.length === 0 ? (
            <p>Nenhum dia de vencimento cadastrado.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Dias de vencimento no mês. Quando o dia não cabe no mês, a data mostra o último dia do mês.</caption>
                <thead>
                  <tr>
                    <th scope="col" className="py-2 text-left font-medium">Cliente</th>
                    <th scope="col" className="py-2 text-left font-medium">Dia</th>
                    <th scope="col" className="py-2 text-left font-medium">Data</th>
                    <th scope="col" className="py-2 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dueDates.map((row) => (
                    <tr key={row.clientId} className="border-t">
                      <td className="py-2">
                        <Link href={clientDetailHref(row.clientId)} className="underline-offset-4 hover:underline">{row.clientName}</Link>
                      </td>
                      <td className="py-2 tabular-nums">{row.dueDay}</td>
                      <td className="py-2 tabular-nums">{row.date ? formatCivilDate(row.date) : ""}</td>
                      <td className="py-2">
                        {(() => {
                          const status = paymentStatus(confirmedReceiptCents(receipts, row.clientId), parseMoney(row.monthlyValue));
                          const overdue = row.active && isOverdue(status, row.date, todayIso);
                          return (
                            <span className="inline-flex gap-1 flex-wrap">
                              <PaymentStatusBadge status={status} />
                              {overdue && <OverdueBadge />}
                            </span>
                          );
                        })()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle><h2>Recebimentos deste mês</h2></CardTitle>
        </CardHeader>
        <CardContent>
          {receipts.length === 0 ? (
            <p>Nenhum recebimento em {month}.</p>
          ) : (
            <ReceiptTable rows={receipts} showReceiver={showReceiver} />
          )}
        </CardContent>
      </Card>
    </>
  );
}

async function divisionLinesOf(
  supabase: Parameters<typeof listReceipts>[0],
  entering: Awaited<ReturnType<typeof listReceipts>>,
) {
  const lines = [];
  for (const receipt of entering) {
    const links = await supabase
      .from("client_partners")
      .select("partner_id, partners!inner(name, active)")
      .eq("client_id", receipt.clientId)
      .eq("active", true);
    const partners = (links.data ?? []).flatMap((link) => {
      const partner = link.partners;
      if (!partner || Array.isArray(partner) || !partner.active) return [];
      return [{ id: link.partner_id, name: partner.name }];
    });
    partners.sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
    const shares = partners.length === 0 ? [] : previewEqualShares(receipt.amount, partners.map((partner) => partner.id), receipt.id);
    const names = new Map(partners.map((partner) => [partner.id, partner.name]));
    lines.push({
      id: receipt.id,
      clientName: receipt.clientName,
      amount: receipt.amount,
      paidOn: receipt.paidOn,
      shares: shares.map((share) => ({ partnerId: share.partnerId, partnerName: names.get(share.partnerId) ?? "Sócio", amount: share.amount })),
    });
  }
  return lines;
}
