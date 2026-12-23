import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { guardPage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { civilMonthOf, periodMonthIso } from "@/domain/competencias/calendar";
import {
  monthLabelOf,
  newReceiptHref,
  parseMonthParam,
  parseReceiptStateFilter,
  RECEIPTS_HREF,
  receiptsListHref,
} from "@/domain/competencias/view";
import { listCompetencies, listReceipts } from "@/server/competencias/competencias";

import { ReceiptTable } from "./_components/receipt-table";

export const metadata: Metadata = { title: "Recebimentos" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ReceiptsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ReceiptsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ReceiptsContent({ searchParams }: { searchParams: SearchParams }) {
  const guard = await guardPage(RECEIPTS_HREF);
  if (!guard.allowed) return guard.node;

  const query = await searchParams;
  const competencies = await listCompetencies(guard.supabase);
  const current = periodMonthIso(civilMonthOf(new Date()));
  const requested = parseMonthParam(query.mes);
  const month = competencies.some((row) => row.periodMonth.slice(0, 10) === requested) ? requested! : current;
  const state = parseReceiptStateFilter(query.situacao);
  const canOperate = guard.role === "ADMINISTRATOR" || guard.role === "OPERATOR";
  const receipts = await listReceipts(guard.supabase, {
    periodMonth: month,
    state: state === "ALL" ? undefined : state,
    includeReceiver: canOperate,
  });
  const monthName = monthLabelOf(`${month}`);
  const filtered = state !== "ALL";

  return (
    <>
      <PageHeader
        title="Recebimentos"
        description="Registro e consulta dos recebimentos dos clientes."
        actions={
          canOperate ? (
            <Link href={newReceiptHref()} className={cn(buttonVariants(), "h-11 md:h-9")}>
              Lançar recebimento
            </Link>
          ) : undefined
        }
      />
      <form method="get" action={RECEIPTS_HREF} className="mb-4 flex flex-col gap-3 md:flex-row md:items-end">
        <label className="grid gap-1 text-sm">
          Mês
          <select name="mes" defaultValue={month} className="h-11 rounded-lg border bg-transparent px-2 md:h-9">
            {competencies.map((row) => (
              <option key={row.id} value={row.periodMonth.slice(0, 10)}>
                {monthLabelOf(row.periodMonth)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Situação
          <select name="situacao" defaultValue={state === "CONFIRMED" ? "confirmados" : state === "REVERSED" ? "estornados" : "todos"} className="h-11 rounded-lg border bg-transparent px-2 md:h-9">
            <option value="todos">Todos</option>
            <option value="confirmados">Confirmados</option>
            <option value="estornados">Estornados</option>
          </select>
        </label>
        <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-11 md:h-9")}>
          Filtrar
        </button>
      </form>
      {receipts.length === 0 ? (
        <div className="grid gap-2">
          <p>{filtered ? "Nenhum recebimento encontrado." : `Nenhum recebimento em ${monthName}.`}</p>
          {filtered && (
            <Link href={receiptsListHref(month, "ALL")} className={cn(buttonVariants({ variant: "outline" }), "h-11 w-fit md:h-9")}>
              Limpar filtros
            </Link>
          )}
        </div>
      ) : (
        <ReceiptTable rows={receipts} showReceiver={canOperate} />
      )}
    </>
  );
}
