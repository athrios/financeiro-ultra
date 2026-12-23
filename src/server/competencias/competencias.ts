import "server-only";

import { describeAccount } from "@/domain/cadastros/receiver-identifiers";
import { previewEqualShares, reversalObligations, sharesDifferByAtMostOneCent, PREVIEW_TIE_BREAK } from "@/domain/competencias/division";
import { dueDateInMonth, parsePeriodMonth, periodMonthIso } from "@/domain/competencias/calendar";
import { parseMoney, toMoneyString } from "@/domain/shared/money";
import type { AppSupabaseClient } from "@/lib/supabase/types";
import { fetchAllRows, optional, unwrap, unwrapMaybe } from "@/server/cadastros/helpers";
import type { CadastroContext } from "@/server/cadastros/types";

export interface CompetencyRow {
  id: string;
  periodMonth: string;
  divisionRecordedAt: string | null;
  receiptCount: number;
}

export interface DueDateRow {
  clientId: string;
  clientName: string;
  active: boolean;
  dueDay: number;
  /** Mensalidade da época da competência, texto decimal. */
  monthlyValue: string;
  /** `aaaa-mm-dd`. Quando o dia não cabe no mês, é o último dia do mês. */
  date: string | null;
}

export interface ShareRow {
  partnerId: string;
  partnerName: string;
  amount: string;
}

export interface ReceiptListItem {
  id: string;
  competencyId: string;
  periodMonth: string;
  clientId: string;
  clientName: string;
  amount: string;
  paidOn: string;
  state: "CONFIRMED" | "REVERSED";
  updatedAt: string;
  receiverId: string;
  receiverLabel: string | null;
  receiverPartnerId: string | null;
  hasAllocation: boolean;
}

export interface ObligationRow {
  debtorPartnerId: string;
  debtorName: string;
  amount: string;
  creditorLabel: string;
}

export interface ReceiptDetail extends ReceiptListItem {
  shares: ShareRow[];
  /** Indicações ativas agora, só para a prévia. Vazio quando a divisão já foi gravada. */
  preview: ShareRow[];
  obligations: ObligationRow[];
  open: boolean;
}

export interface LaunchOptions {
  openCompetencies: { id: string; periodMonth: string }[];
  clients: { id: string; legalName: string; monthlyValue: string; dueDay: number | null; partners: { id: string; name: string }[] }[];
  receivers: { id: string; label: string }[];
}

function moneyText(value: unknown): string {
  const text = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  return toMoneyString(parseMoney(text));
}

function isState(value: string): value is "CONFIRMED" | "REVERSED" {
  return value === "CONFIRMED" || value === "REVERSED";
}

export async function ensureCompetencies(supabase: AppSupabaseClient): Promise<void> {
  unwrap(await supabase.rpc("ensure_competencies", {}));
}

export async function listCompetencies(supabase: AppSupabaseClient): Promise<CompetencyRow[]> {
  await ensureCompetencies(supabase);
  const competencies = await fetchAllRows((from, to) =>
    supabase.from("competencies").select("id, period_month, division_recorded_at").order("period_month").order("id").range(from, to),
  );
  const receipts = await fetchAllRows((from, to) =>
    supabase.from("receipts").select("competency_id").order("id").range(from, to),
  );
  const counts = new Map<string, number>();
  for (const receipt of receipts) {
    counts.set(receipt.competency_id, (counts.get(receipt.competency_id) ?? 0) + 1);
  }
  return competencies.map((row) => ({
    id: row.id,
    periodMonth: row.period_month,
    divisionRecordedAt: row.division_recorded_at,
    receiptCount: counts.get(row.id) ?? 0,
  }));
}

export async function listDueDates(supabase: AppSupabaseClient, periodMonth: string): Promise<DueDateRow[]> {
  const period = parsePeriodMonth(periodMonth.slice(0, 10));
  if (!period) return [];
  const clients = await fetchAllRows((from, to) =>
    supabase
      .from("clients")
      .select("id, legal_name, active, due_day, default_monthly_value")
      .not("due_day", "is", null)
      .order("legal_name")
      .order("id")
      .range(from, to),
  );

  // Busca a mensalidade da época para cada cliente neste período.
  // A função monthly_values_for_period aplica as regras da mudança 1:
  // - valor vigente no fim do dia 1º em Brasília (mudança no próprio dia 1º já vale);
  // - cliente criado depois do dia 1º usa a mensalidade vigente mais recente nesse mês.
  const monthlyValuesRows = await fetchAllRows((from, to) =>
    supabase
      .rpc("monthly_values_for_period", { p_period_month: periodMonthIso(period).slice(0, 10) })
      .range(from, to),
  );
  const monthlyValueMap = new Map<string, string>(
    monthlyValuesRows.map((row) => [row.client_id, row.monthly_value]),
  );

  return clients.flatMap((client) => {
    if (client.due_day === null) return [];
    // Usa a mensalidade da época; se não encontrar (não deveria), usa o valor atual.
    const monthlyValue = monthlyValueMap.get(client.id) ?? moneyText(client.default_monthly_value);
    return [
      {
        clientId: client.id,
        clientName: client.legal_name,
        active: client.active,
        dueDay: client.due_day,
        monthlyValue,
        date: dueDateInMonth(client.due_day, period),
      },
    ];
  });
}

async function clientNames(supabase: AppSupabaseClient, ids: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let start = 0; start < unique.length; start += 100) {
    const chunk = unique.slice(start, start + 100);
    const rows = await fetchAllRows((from, to) =>
      supabase.from("clients").select("id, legal_name").in("id", chunk).order("id").range(from, to),
    );
    for (const row of rows) names.set(row.id, row.legal_name);
  }
  return names;
}

async function partnerNames(supabase: AppSupabaseClient, ids: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids)];
  for (let start = 0; start < unique.length; start += 100) {
    const chunk = unique.slice(start, start + 100);
    const rows = await fetchAllRows((from, to) =>
      supabase.from("partners").select("id, name").in("id", chunk).order("id").range(from, to),
    );
    for (const row of rows) names.set(row.id, row.name);
  }
  return names;
}

async function receiverLabels(supabase: AppSupabaseClient, ids: readonly string[]): Promise<Map<string, { label: string; partnerId: string }>> {
  const labels = new Map<string, { label: string; partnerId: string }>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return labels;
  const receivers = await fetchAllRows((from, to) =>
    supabase.from("receivers").select("id, holder_name, partner_id").in("id", unique).order("id").range(from, to),
  );
  const partners = await partnerNames(
    supabase,
    receivers.map((row) => row.partner_id),
  );
  for (const receiver of receivers) {
    const partner = partners.get(receiver.partner_id) ?? "Sócio";
    labels.set(receiver.id, { label: `${receiver.holder_name} · ${partner}`, partnerId: receiver.partner_id });
  }
  return labels;
}

export async function listReceipts(
  supabase: AppSupabaseClient,
  input: { competencyId?: string; periodMonth?: string; state?: "CONFIRMED" | "REVERSED"; includeReceiver: boolean },
): Promise<ReceiptListItem[]> {
  const competencies = await fetchAllRows((from, to) =>
    supabase.from("competencies").select("id, period_month").order("period_month").range(from, to),
  );
  const byId = new Map(competencies.map((row) => [row.id, row.period_month]));
  const competencyId =
    input.competencyId ??
    (input.periodMonth ? competencies.find((row) => row.period_month.slice(0, 10) === input.periodMonth)?.id : undefined);

  const receipts = await fetchAllRows((from, to) => {
    let query = supabase
      .from("receipts")
      .select("id, competency_id, client_id, receiver_id, amount, paid_on, state, updated_at")
      .order("paid_on")
      .order("id");
    if (competencyId) query = query.eq("competency_id", competencyId);
    if (input.state) query = query.eq("state", input.state);
    return query.range(from, to);
  });

  const clients = await clientNames(
    supabase,
    receipts.map((row) => row.client_id),
  );
  const allocated = new Set<string>();
  if (receipts.length > 0) {
    const allocations = await fetchAllRows((from, to) =>
      supabase
        .from("receipt_allocations")
        .select("receipt_id")
        .in(
          "receipt_id",
          receipts.map((row) => row.id),
        )
        .order("id")
        .range(from, to),
    );
    for (const row of allocations) allocated.add(row.receipt_id);
  }
  const receivers = input.includeReceiver
    ? await receiverLabels(
        supabase,
        receipts.map((row) => row.receiver_id),
      )
    : new Map<string, { label: string; partnerId: string }>();

  return receipts.flatMap((row) => {
    if (!isState(row.state)) return [];
    return [
      {
        id: row.id,
        competencyId: row.competency_id,
        periodMonth: byId.get(row.competency_id) ?? "",
        clientId: row.client_id,
        clientName: clients.get(row.client_id) ?? "Cliente",
        amount: moneyText(row.amount),
        paidOn: row.paid_on,
        state: row.state,
        updatedAt: row.updated_at,
        receiverId: row.receiver_id,
        receiverLabel: receivers.get(row.receiver_id)?.label ?? null,
        receiverPartnerId: receivers.get(row.receiver_id)?.partnerId ?? null,
        hasAllocation: allocated.has(row.id),
      },
    ];
  });
}

export async function getReceiptDetail(
  supabase: AppSupabaseClient,
  id: string,
  includeReceiver: boolean,
): Promise<ReceiptDetail | null> {
  const receipt = unwrapMaybe(
    await supabase
      .from("receipts")
      .select("id, competency_id, client_id, receiver_id, amount, paid_on, state, updated_at")
      .eq("id", id)
      .maybeSingle(),
  );
  if (!receipt || !isState(receipt.state)) return null;

  const competency = unwrapMaybe(
    await supabase.from("competencies").select("id, period_month, division_recorded_at").eq("id", receipt.competency_id).maybeSingle(),
  );
  if (!competency) return null;

  const clientName = (await clientNames(supabase, [receipt.client_id])).get(receipt.client_id) ?? "Cliente";
  const receiver = includeReceiver ? (await receiverLabels(supabase, [receipt.receiver_id])).get(receipt.receiver_id) : undefined;

  const allocationRows = await fetchAllRows((from, to) =>
    supabase
      .from("receipt_allocations")
      .select("partner_id, amount")
      .eq("receipt_id", id)
      .order("partner_id")
      .range(from, to),
  );
  const partners = await partnerNames(
    supabase,
    allocationRows.map((row) => row.partner_id),
  );
  const shares: ShareRow[] = allocationRows.map((row) => ({
    partnerId: row.partner_id,
    partnerName: partners.get(row.partner_id) ?? "Sócio",
    amount: moneyText(row.amount),
  }));

  let preview: ShareRow[] = [];
  if (receipt.state === "CONFIRMED" && shares.length === 0) {
    preview = await previewForClient(supabase, receipt.client_id, moneyText(receipt.amount), id);
  }

  let obligations: ObligationRow[] = [];
  if (includeReceiver && shares.length > 0 && receipt.state === "REVERSED") {
    const rows = await fetchAllRows((from, to) =>
      supabase
        .from("reversal_obligations")
        .select("debtor_partner_id, amount, creditor_receiver_id")
        .eq("receipt_id", id)
        .order("id")
        .range(from, to),
    );
    const debtors = await partnerNames(
      supabase,
      rows.map((row) => row.debtor_partner_id),
    );
    const creditors = await receiverLabels(
      supabase,
      rows.map((row) => row.creditor_receiver_id),
    );
    obligations = rows.map((row) => ({
      debtorPartnerId: row.debtor_partner_id,
      debtorName: debtors.get(row.debtor_partner_id) ?? "Sócio",
      amount: moneyText(row.amount),
      creditorLabel: creditors.get(row.creditor_receiver_id)?.label ?? "conta",
    }));
  }

  return {
    id: receipt.id,
    competencyId: receipt.competency_id,
    periodMonth: competency.period_month,
    clientId: receipt.client_id,
    clientName,
    amount: moneyText(receipt.amount),
    paidOn: receipt.paid_on,
    state: receipt.state,
    updatedAt: receipt.updated_at,
    receiverId: receipt.receiver_id,
    receiverLabel: receiver?.label ?? null,
    receiverPartnerId: receiver?.partnerId ?? null,
    hasAllocation: shares.length > 0,
    shares,
    preview,
    obligations,
    open: competency.division_recorded_at === null,
  };
}

async function previewForClient(
  supabase: AppSupabaseClient,
  clientId: string,
  amount: string,
  tieBreak: string,
): Promise<ShareRow[]> {
  const links = await fetchAllRows((from, to) =>
    supabase
      .from("client_partners")
      .select("partner_id")
      .eq("client_id", clientId)
      .eq("active", true)
      .order("partner_id")
      .range(from, to),
  );
  if (links.length === 0) return [];
  const partners = await fetchAllRows((from, to) =>
    supabase
      .from("partners")
      .select("id, name, active")
      .in(
        "id",
        links.map((link) => link.partner_id),
      )
      .eq("active", true)
      .order("name")
      .range(from, to),
  );
  if (partners.length === 0) return [];
  const ordered = [...partners].sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
  const shares = previewEqualShares(
    amount,
    ordered.map((partner) => partner.id),
    tieBreak,
  );
  const byId = new Map(ordered.map((partner) => [partner.id, partner.name]));
  return shares.map((share) => ({ partnerId: share.partnerId, partnerName: byId.get(share.partnerId) ?? "Sócio", amount: share.amount }));
}

export async function loadLaunchOptions(supabase: AppSupabaseClient): Promise<LaunchOptions> {
  await ensureCompetencies(supabase);
  const competencies = await fetchAllRows((from, to) =>
    supabase
      .from("competencies")
      .select("id, period_month, division_recorded_at")
      .is("division_recorded_at", null)
      .order("period_month")
      .range(from, to),
  );
  const clients = await fetchAllRows((from, to) =>
    supabase.from("clients").select("id, legal_name, default_monthly_value, due_day").eq("active", true).order("legal_name").order("id").range(from, to),
  );
  const links = clients.length
    ? await fetchAllRows((from, to) =>
        supabase
          .from("client_partners")
          .select("client_id, partner_id")
          .eq("active", true)
          .in(
            "client_id",
            clients.map((client) => client.id),
          )
          .order("id")
          .range(from, to),
      )
    : [];
  const partnerRows = links.length
    ? await fetchAllRows((from, to) =>
        supabase
          .from("partners")
          .select("id, name, active")
          .in(
            "id",
            links.map((link) => link.partner_id),
          )
          .eq("active", true)
          .order("name")
          .range(from, to),
      )
    : [];
  const partnerById = new Map(partnerRows.map((partner) => [partner.id, partner.name]));
  const partnersOf = new Map<string, { id: string; name: string }[]>();
  for (const link of links) {
    const name = partnerById.get(link.partner_id);
    if (!name) continue;
    const list = partnersOf.get(link.client_id) ?? [];
    list.push({ id: link.partner_id, name });
    partnersOf.set(link.client_id, list);
  }

  const receivers = await fetchAllRows((from, to) =>
    supabase.from("receivers").select("id, holder_name, partner_id, active").eq("active", true).order("holder_name").order("id").range(from, to),
  );
  const receiverPartners = receivers.length
    ? await fetchAllRows((from, to) =>
        supabase
          .from("partners")
          .select("id, name, active")
          .in(
            "id",
            receivers.map((receiver) => receiver.partner_id),
          )
          .eq("active", true)
          .order("id")
          .range(from, to),
      )
    : [];
  const activePartner = new Map(receiverPartners.map((partner) => [partner.id, partner.name]));
  const labels = receivers.flatMap((receiver) => {
    const partner = activePartner.get(receiver.partner_id);
    if (!partner) return [];
    return [{ id: receiver.id, holder: receiver.holder_name, partner, partnerId: receiver.partner_id }];
  });
  const dupes = new Map<string, number>();
  for (const label of labels) {
    const key = `${label.partnerId}|${label.holder}`;
    dupes.set(key, (dupes.get(key) ?? 0) + 1);
  }
  const colliding = labels.filter((label) => (dupes.get(`${label.partnerId}|${label.holder}`) ?? 0) > 1).map((label) => label.id);
  const distinguisher = new Map<string, string>();
  if (colliding.length > 0) {
    const identifiers = await fetchAllRows((from, to) =>
      supabase
        .from("receiver_identifiers")
        .select("receiver_id, identifier_type, value, bank_name, branch, account_number, active")
        .in("receiver_id", colliding)
        .eq("active", true)
        .order("created_at")
        .range(from, to),
    );
    for (const item of identifiers) {
      if (distinguisher.has(item.receiver_id)) continue;
      if (item.identifier_type === "PIX_KEY" && item.value) distinguisher.set(item.receiver_id, item.value);
      else if (item.identifier_type === "BANK_ACCOUNT" && item.bank_name && item.branch && item.account_number) {
        distinguisher.set(item.receiver_id, describeAccount({ bankName: item.bank_name, branch: item.branch, accountNumber: item.account_number }));
      }
    }
  }

  return {
    openCompetencies: competencies.map((row) => ({ id: row.id, periodMonth: row.period_month })),
    clients: clients.map((client) => ({
      id: client.id,
      legalName: client.legal_name,
      monthlyValue: moneyText(client.default_monthly_value),
      dueDay: client.due_day,
      partners: (partnersOf.get(client.id) ?? []).sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id)),
    })),
    receivers: labels.map((label) => {
      const extra = distinguisher.get(label.id);
      const base = `${label.holder} · ${label.partner}`;
      return { id: label.id, label: extra ? `${base} · ${extra}` : base };
    }),
  };
}

/** Prévia pedida pelo formulário. Não grava. A chave provisória é `preview`. */
export async function previewReceipt(
  supabase: AppSupabaseClient,
  clientId: string,
  amount: string,
): Promise<{ shares: ShareRow[]; uneven: boolean }> {
  const shares = await previewForClient(supabase, clientId, amount, PREVIEW_TIE_BREAK);
  return { shares, uneven: sharesDifferByAtMostOneCent(shares) && shares.some((share) => share.amount !== shares[0]?.amount) };
}

export function obligationsFromShares(receiverPartnerId: string, shares: readonly ShareRow[], creditorLabel: string): ObligationRow[] {
  return reversalObligations(
    receiverPartnerId,
    shares.map((share) => ({ partnerId: share.partnerId, amount: share.amount })),
  ).map((share) => ({
    debtorPartnerId: share.partnerId,
    debtorName: shares.find((row) => row.partnerId === share.partnerId)?.partnerName ?? "Sócio",
    amount: share.amount,
    creditorLabel,
  }));
}

export async function confirmReceipt(
  ctx: CadastroContext,
  input: { competencyId: string; clientId: string; receiverId: string; amount: string; paidOn: string; reason: string | null },
): Promise<{ id: string }> {
  const row = unwrap(
    await ctx.supabase.rpc("confirm_receipt", {
      p_competency_id: input.competencyId,
      p_client_id: input.clientId,
      p_receiver_id: input.receiverId,
      p_amount: input.amount,
      p_paid_on: input.paidOn,
      p_reason: input.reason ?? undefined,
      p_correlation_id: optional(ctx.correlationId),
    }),
  );
  return { id: row.id };
}

export async function markReceiptReversed(
  ctx: CadastroContext,
  input: { receiptId: string; expectedUpdatedAt: string; reason: string | null },
): Promise<void> {
  unwrap(
    await ctx.supabase.rpc("mark_receipt_reversed", {
      p_receipt_id: input.receiptId,
      p_expected_updated_at: input.expectedUpdatedAt,
      p_reason: input.reason ?? undefined,
      p_correlation_id: optional(ctx.correlationId),
    }),
  );
}

export async function recordDivision(ctx: CadastroContext, input: { competencyId: string; reason: string | null }): Promise<void> {
  unwrap(
    await ctx.supabase.rpc("record_division", {
      p_competency_id: input.competencyId,
      p_reason: input.reason ?? undefined,
      p_correlation_id: optional(ctx.correlationId),
    }),
  );
}

export function competencyById(rows: readonly CompetencyRow[], id: string): CompetencyRow | undefined {
  return rows.find((row) => row.id === id);
}
