"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { dateBelongsToMonth, parsePeriodMonth } from "@/domain/competencias/calendar";
import { monthLabelOf, receiptHref } from "@/domain/competencias/view";
import { parseMoneyInput } from "@/domain/shared/money-input";
import { toAppError } from "@/lib/errors";
import { toActionFailure } from "@/server/cadastros/action-support";
import { authorizeOperate } from "@/server/cadastros/authorize";
import { confirmReceipt, markReceiptReversed, previewReceipt } from "@/server/competencias/competencias";

const LOGIN = "/login?aviso=sessao-expirada";

export type ReceiptFormState =
  | { status: "idle" }
  | { status: "error"; message: string; field?: string; hint?: string };

export type PreviewState =
  | { status: "idle" }
  | { status: "ok"; shares: { partnerId: string; partnerName: string; amount: string }[]; uneven: boolean }
  | { status: "error"; message: string };

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

async function failure(error: unknown, correlationId: string | null): Promise<ReceiptFormState> {
  const mapped = await toActionFailure(error, "receipt.write", correlationId);
  return { status: "error", message: mapped.error.message, field: mapped.error.field, hint: mapped.error.hint };
}

export async function previewReceiptAction(_previous: PreviewState, formData: FormData): Promise<PreviewState> {
  const access = await authorizeOperate();
  if (access.kind !== "ok") return { status: "error", message: "Não foi possível calcular a prévia." };
  const money = parseMoneyInput(text(formData, "amount"));
  const clientId = text(formData, "clientId");
  if (!money.ok || money.cents <= 0 || clientId === "") return { status: "idle" };
  try {
    const preview = await previewReceipt(access.ctx.supabase, clientId, money.decimal);
    return { status: "ok", shares: preview.shares, uneven: preview.uneven };
  } catch (error) {
    const app = toAppError(error);
    return { status: "error", message: app.code === "UNEXPECTED" ? "Não foi possível calcular a prévia." : app.message };
  }
}

export async function confirmReceiptAction(_previous: ReceiptFormState, formData: FormData): Promise<ReceiptFormState> {
  const access = await authorizeOperate();
  if (access.kind === "unauthenticated") redirect(LOGIN);
  if (access.kind === "forbidden") return { status: "error", message: access.error.message, hint: access.error.hint };

  const competencyId = text(formData, "competencyId");
  const clientId = text(formData, "clientId");
  const receiverId = text(formData, "receiverId");
  const paidOn = text(formData, "paidOn");
  const reason = text(formData, "reason");
  const money = parseMoneyInput(text(formData, "amount"));
  if (!money.ok || money.cents <= 0) return { status: "error", message: "Informe um valor maior que zero.", field: "amount" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) return { status: "error", message: "A data precisa cair no mês da competência.", field: "paidOn" };

  let savedId = "";
  try {
    const competency = await access.ctx.supabase.from("competencies").select("period_month, division_recorded_at").eq("id", competencyId).maybeSingle();
    if (competency.error) throw competency.error;
    if (!competency.data) return { status: "error", message: "Esta competência não está disponível." };
    if (competency.data.division_recorded_at) {
      return { status: "error", message: "Esta competência já não aceita lançamento.", hint: "COMPETENCY_CLOSED" };
    }
    const period = parsePeriodMonth(String(competency.data.period_month).slice(0, 10));
    if (!period || !dateBelongsToMonth(paidOn, period)) {
      return { status: "error", message: `A data precisa cair em ${monthLabelOf(String(competency.data.period_month))}.`, field: "paidOn" };
    }
    const saved = await confirmReceipt(access.ctx, {
      competencyId,
      clientId,
      receiverId,
      amount: money.decimal,
      paidOn,
      reason: reason === "" ? null : reason,
    });
    savedId = saved.id;
    revalidatePath("/recebimentos");
    revalidatePath(`/recebimentos/${saved.id}`);
    revalidatePath("/competencias");
    revalidatePath(`/competencias/${competencyId}`);
  } catch (error) {
    return failure(error, access.ctx.correlationId);
  }
  redirect(`${receiptHref(savedId)}?aviso=confirmado`);
}

export async function markReceiptReversedAction(_previous: ReceiptFormState, formData: FormData): Promise<ReceiptFormState> {
  const access = await authorizeOperate();
  if (access.kind === "unauthenticated") redirect(LOGIN);
  if (access.kind === "forbidden") return { status: "error", message: access.error.message, hint: access.error.hint };

  const receiptId = text(formData, "receiptId");
  const expectedUpdatedAt = text(formData, "expectedUpdatedAt");
  const reason = text(formData, "reason");
  try {
    await markReceiptReversed(access.ctx, {
      receiptId,
      expectedUpdatedAt,
      reason: reason === "" ? null : reason,
    });
    revalidatePath(`/recebimentos/${receiptId}`);
    revalidatePath("/recebimentos");
    revalidatePath("/competencias");
  } catch (error) {
    return failure(error, access.ctx.correlationId);
  }
  redirect(`${receiptHref(receiptId)}?aviso=estornado`);
}
