import { formatMonthlyValue } from "@/domain/cadastros/client-view";
import { CENT_NOTE } from "@/domain/competencias/view";

export interface ShareLine {
  partnerId: string;
  partnerName: string;
  amount: string;
}

export function ShareList({ shares, total, uneven, note }: { shares: readonly ShareLine[]; total: string; uneven: boolean; note?: string }) {
  return (
    <div className="grid gap-2 text-sm">
      <ul className="grid gap-1">
        {shares.map((share) => (
          <li key={share.partnerId} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 break-words">{share.partnerName}</span>
            <span className="shrink-0 tabular-nums">{formatMonthlyValue(share.amount)}</span>
          </li>
        ))}
      </ul>
      <p>
        Soma: <span className="tabular-nums">{formatMonthlyValue(total)}</span>
      </p>
      {uneven && <p className="text-muted-foreground">{CENT_NOTE}</p>}
      {note && <p className="text-muted-foreground">{note}</p>}
    </div>
  );
}

export function sharesUneven(shares: readonly ShareLine[]): boolean {
  return shares.length > 1 && shares.some((share) => share.amount !== shares[0]?.amount);
}
