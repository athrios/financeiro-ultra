import Link from "next/link";

import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { formatCivilDate } from "@/domain/competencias/calendar";
import { divisionLabel, receiptHref } from "@/domain/competencias/view";
import type { ReceiptListItem } from "@/server/competencias/competencias";
import { cn } from "@/lib/utils";

import { ReceiptStateBadge } from "../../competencias/_components/situation-badges";

const linkClass = "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring";

export function ReceiptTable({ rows, showReceiver }: { rows: readonly ReceiptListItem[]; showReceiver: boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border md:block">
        <table className="w-full caption-bottom text-sm">
          <caption className="sr-only">Recebimentos</caption>
          <thead className="[&_tr]:border-b">
            <tr>
              <th scope="col" className="h-10 px-3 text-left font-medium">Cliente</th>
              <th scope="col" className="h-10 px-3 text-right font-medium">Valor</th>
              <th scope="col" className="h-10 px-3 text-left font-medium">Data</th>
              {showReceiver && <th scope="col" className="h-10 px-3 text-left font-medium">Recebedor</th>}
              <th scope="col" className="h-10 px-3 text-left font-medium">Situação</th>
              <th scope="col" className="h-10 px-3 text-left font-medium">Divisão</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <Link href={`/clientes/${row.clientId}`} className={linkClass}>{row.clientName}</Link>
                </td>
                <td className="px-3 py-2 text-right">
                  <Link
                    href={receiptHref(row.id)}
                    className={cn(linkClass, "tabular-nums")}
                    aria-label={`Abrir recebimento de ${row.clientName}, ${formatMonthlyValue(row.amount)}`}
                  >
                    {formatMonthlyValue(row.amount)}
                  </Link>
                </td>
                <td className="px-3 py-2 tabular-nums">{formatCivilDate(row.paidOn)}</td>
                {showReceiver && (
                  <td className="px-3 py-2">
                    {row.receiverPartnerId ? (
                      <Link href={`/configuracoes/socios/${row.receiverPartnerId}/recebedores/${row.receiverId}`} className={linkClass}>
                        {row.receiverLabel}
                      </Link>
                    ) : (
                      row.receiverLabel
                    )}
                  </td>
                )}
                <td className="px-3 py-2"><ReceiptStateBadge state={row.state} /></td>
                <td className="px-3 py-2">{divisionLabel(row.state, row.hasAllocation)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="grid gap-3 md:hidden" aria-label="Recebimentos">
        {rows.map((row) => (
          <li key={row.id} className="grid gap-1 rounded-lg border px-3 py-2 text-sm">
            <div className="flex items-start justify-between gap-2">
              <Link href={`/clientes/${row.clientId}`} className={linkClass}>{row.clientName}</Link>
              <ReceiptStateBadge state={row.state} />
            </div>
            <Link href={receiptHref(row.id)} className={cn(linkClass, "tabular-nums")} aria-label={`Abrir recebimento de ${row.clientName}, ${formatMonthlyValue(row.amount)}`}>
              {formatMonthlyValue(row.amount)}
            </Link>
            <p className="tabular-nums">{formatCivilDate(row.paidOn)}</p>
            {showReceiver && row.receiverLabel && <p>{row.receiverLabel}</p>}
            <p>{divisionLabel(row.state, row.hasAllocation)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
