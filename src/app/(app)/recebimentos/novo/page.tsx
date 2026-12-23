import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Breadcrumbs } from "@/components/form/breadcrumbs";
import { guardOperatePage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { competencyHref, monthLabelOf, parseCompetencyParam, RECEIPTS_HREF } from "@/domain/competencias/view";
import { listCompetencies, loadLaunchOptions } from "@/server/competencias/competencias";

import { ReceiptForm } from "../_components/receipt-form";

export const metadata: Metadata = { title: "Lançar recebimento" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewReceiptPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <NewReceiptContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewReceiptContent({ searchParams }: { searchParams: SearchParams }) {
  const guard = await guardOperatePage(RECEIPTS_HREF);
  if (!guard.allowed) return guard.node;

  const query = await searchParams;
  const requested = parseCompetencyParam(query.competencia);
  const competencies = await listCompetencies(guard.supabase);
  const chosen = competencies.find((row) => row.id === requested);
  if (chosen && chosen.divisionRecordedAt !== null) {
    const month = monthLabelOf(chosen.periodMonth);
    return (
      <>
        <Breadcrumbs items={[{ label: "Recebimentos", href: RECEIPTS_HREF }, { label: "Lançar recebimento" }]} />
        <PageHeader title="Esta competência já não aceita lançamento." />
        <p className="mb-4 text-sm">A divisão deste mês já foi gravada.</p>
        <Link href={competencyHref(chosen.id)} className="text-sm underline-offset-4 hover:underline">
          Voltar para {month}
        </Link>
      </>
    );
  }

  const options = await loadLaunchOptions(guard.supabase);
  return (
    <>
      <Breadcrumbs items={[{ label: "Recebimentos", href: RECEIPTS_HREF }, { label: "Lançar recebimento" }]} />
      <PageHeader title="Lançar recebimento" description="A prévia não é gravada." />
      <ReceiptForm options={options} initialCompetencyId={chosen?.id ?? null} isAdmin={guard.role === "ADMINISTRATOR"} />
    </>
  );
}
