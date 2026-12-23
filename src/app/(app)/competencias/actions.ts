"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { competencyHref } from "@/domain/competencias/view";
import { toActionFailure } from "@/server/cadastros/action-support";
import { authorizeAdmin } from "@/server/cadastros/authorize";
import { recordDivision } from "@/server/competencias/competencias";

const LOGIN = "/login?aviso=sessao-expirada";

export type DivisionFormState = { status: "idle" } | { status: "error"; message: string; hint?: string };

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function recordDivisionAction(_previous: DivisionFormState, formData: FormData): Promise<DivisionFormState> {
  const access = await authorizeAdmin();
  if (access.kind === "unauthenticated") redirect(LOGIN);
  if (access.kind === "forbidden") return { status: "error", message: access.error.message, hint: access.error.hint };

  const competencyId = text(formData, "competencyId");
  const reason = text(formData, "reason");
  try {
    await recordDivision(access.ctx, { competencyId, reason: reason === "" ? null : reason });
    revalidatePath("/competencias");
    revalidatePath(`/competencias/${competencyId}`);
    revalidatePath("/recebimentos");
  } catch (error) {
    const mapped = await toActionFailure(error, "division.record", access.ctx.correlationId);
    return { status: "error", message: mapped.error.message, hint: mapped.error.hint };
  }
  redirect(`${competencyHref(competencyId)}?aviso=gravada`);
}
