import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { guardPage } from "@/components/shell/page-guard";
import { PageHeader } from "@/components/shell/page-header";
import { ContentSkeleton } from "@/components/shell/skeletons";
import { EmptyState } from "@/components/shell/empty-state";
import { CalendarDays } from "lucide-react";
import { civilMonthOf, periodMonthIso } from "@/domain/competencias/calendar";
import { COMPETENCIES_DESCRIPTION, COMPETENCIES_HREF, competencyHref, monthLabelOf } from "@/domain/competencias/view";
import { listCompetencies } from "@/server/competencias/competencias";

import { CompetencyStateBadge, MonthCurrentBadge } from "./_components/situation-badges";

export const metadata: Metadata = { title: "Competências" };

export default function CompetenciesPage() {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <CompetenciesContent />
    </Suspense>
  );
}

async function CompetenciesContent() {
  const guard = await guardPage(COMPETENCIES_HREF);
  if (!guard.allowed) return guard.node;

  const rows = await listCompetencies(guard.supabase);
  const current = periodMonthIso(civilMonthOf(new Date()));

  return (
    <>
      <PageHeader title="Competências" description={COMPETENCIES_DESCRIPTION} />
      {rows.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Nenhuma competência neste horizonte." />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full caption-bottom text-sm">
            <caption className="sr-only">Competências do mês corrente até o mesmo mês dois anos à frente, em horário de Brasília.</caption>
            <thead className="[&_tr]:border-b">
              <tr>
                <th scope="col" className="h-10 px-3 text-left font-medium">Mês</th>
                <th scope="col" className="h-10 px-3 text-left font-medium">Situação</th>
                <th scope="col" className="h-10 px-3 text-right font-medium">Recebimentos</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const month = row.periodMonth.slice(0, 10);
                return (
                  <tr key={row.id} className="border-b last:border-0">
                    <td className="px-3 py-3">
                      <Link
                        href={competencyHref(row.id)}
                        className="inline-flex min-h-11 items-center gap-2 rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        {monthLabelOf(row.periodMonth)}
                      </Link>
                      {month === current && (
                        <span className="ml-2 align-middle">
                          <MonthCurrentBadge />
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <CompetencyStateBadge recorded={row.divisionRecordedAt !== null} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{row.receiptCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
