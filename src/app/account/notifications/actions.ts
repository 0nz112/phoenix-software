"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";

export async function markAllReadAction() {
  const me = await requireUser();
  await db.asUser(me.id, (q) => q.query("update notifications set read_at = now() where read_at is null"));
  revalidatePath("/", "layout");
}

/** Marks one notification read and follows its link (only internal paths). */
export async function openNotificationAction(fd: FormData) {
  const me = await requireUser();
  const id = z.string().uuid().parse(fd.get("id"));
  const row = await db.asUser(me.id, (q) => q.one<{ link: string | null }>("update notifications set read_at = coalesce(read_at, now()) where id = $1 returning link", [id]));
  revalidatePath("/", "layout");
  const link = row?.link;
  redirect(link && link.startsWith("/") && !link.startsWith("//") ? link : "/account/notifications");
}
