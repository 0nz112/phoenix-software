"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formObject, toActionError, zDate, zodToState, zOpt, zOptUuid, type ActionState } from "@/lib/actions";

const contractSchema = z.object({
  promoter_id: z.string().uuid(),
  first_sale_type: z.enum(["percent", "fixed"]),
  first_sale_value: z.coerce.number({ message: "اكتب رقماً" }).min(0).max(1e10),
  renewal_percent: z.coerce.number({ message: "اكتب رقماً" }).min(0, "0–100").max(100, "0–100"),
  renewal_eligible_months: z.preprocess((v) => (v === "" ? null : v), z.coerce.number().int().min(1).max(120).nullable()),
  hold_days: z.coerce.number().int().min(0).max(365).default(0),
  effective_from: zDate,
  terms: zOpt(2000),
});

export async function setContractAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("promoters.manage_contracts");
  const parsed = contractSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (d.first_sale_type === "percent" && d.first_sale_value > 100) return { error: "النسبة يجب أن تكون بين 0 و 100.", fieldErrors: { first_sale_value: "0–100" } };
  try {
    await db.asUser(me.id, (q) => q.query("select app.set_promoter_contract($1, $2, $3, $4, $5, $6, $7, $8)", [
      d.promoter_id, d.first_sale_type, d.first_sale_value, d.renewal_percent, d.renewal_eligible_months, d.hold_days, d.effective_from, d.terms,
    ]));
    revalidatePath(`/admin/promoters/${d.promoter_id}`);
    return { ok: true, message: "تم حفظ نسخة العقد الجديدة — العمولات السابقة لا تتأثر" };
  } catch (e) {
    return toActionError(e);
  }
}

const profileSchema = z.object({
  id: z.string().uuid(),
  manager_id: zOptUuid,
  governorate: zOpt(60),
  city: zOpt(80),
  status: z.enum(["active", "suspended", "terminated"]),
  notes: zOpt(2000),
});

export async function updatePromoterAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requirePermission("promoters.manage");
  const parsed = profileSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodToState(parsed.error);
  const d = parsed.data;
  if (d.manager_id === d.id) return { error: "لا يمكن أن يكون المروج مدير نفسه." };
  try {
    await db.asUser(me.id, (q) => q.query("update promoters set manager_id=$2, governorate=$3, city=$4, status=$5, notes=$6 where id=$1", [d.id, d.manager_id, d.governorate, d.city, d.status, d.notes]));
    revalidatePath(`/admin/promoters/${d.id}`);
    return { ok: true, message: "تم الحفظ" };
  } catch (e) {
    return toActionError(e);
  }
}
