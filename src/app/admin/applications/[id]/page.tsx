import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { PageHeader } from "@/components/dashboard/stat-card";
import { DetailList, Section } from "@/components/admin/detail";
import { ActionForm } from "@/components/admin/action-form";
import { DialogForm } from "@/components/admin/dialog-form";
import { SelectField, TextAreaField, TextField } from "@/components/admin/fields";
import { StatusBadge } from "@/components/admin/status-badge";
import { WaButton } from "@/components/admin/wa-button";
import { SubmitButton } from "@/components/auth/submit-button";
import { Button } from "@/components/ui/button";
import { APP_STATUS } from "@/lib/labels";
import { formatDateTime } from "@/lib/utils";
import { convertApplicationAction, reviewApplicationAction } from "../actions";

type A = { id: string; full_name: string; phone: string; whatsapp: string | null; governorate: string; area: string | null; age: number | null; experience: string | null;
  has_sales_experience: boolean; has_transport: boolean; availability: string | null; motivation: string | null; cv_path: string | null; status: string;
  review_notes: string | null; interview_at: Date | null; converted_user_id: string | null; created_at: Date; cv_file_id: string | null; reviewer: string | null };

function toLocalInput(d: Date | null) {
  if (!d) return "";
  return new Date(d.getTime() + 3 * 3600e3).toISOString().slice(0, 16);
}

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requirePermission("applications.manage");
  const a = await db.asUser(me.id, (q) => q.one<A>(
    `select a.*, f.id as cv_file_id, r.full_name as reviewer from promoter_applications a
       left join files f on f.path = a.cv_path left join users r on r.id = a.reviewed_by where a.id = $1`, [id]));
  if (!a) notFound();
  const suggested = `rep.${a.phone.replace(/\D/g, "").slice(-6)}`;
  return (
    <>
      <PageHeader title={a.full_name} description={`طلب انضمام · ${formatDateTime(a.created_at)}`}
        actions={<>
          <WaButton phone={a.whatsapp ?? a.phone} text={`مرحباً ${a.full_name}، معك فريق Phoenix بخصوص طلب انضمامك إلى فريق المبيعات.`} />
          {a.converted_user_id ? <Button asChild size="sm" variant="outline"><Link href={`/admin/promoters/${a.converted_user_id}`}>ملف المروج</Link></Button> : null}
          {a.status === "accepted" ? (
            <DialogForm trigger="إنشاء حساب مروج" triggerProps={{ variant: "fire" }} title="إنشاء حساب مروج" description="سيُنشأ حساب بدور «مروج» بعقد العمولة الافتراضي من إعدادات الشركة، ويُطلب منه تغيير كلمة المرور عند أول دخول." action={convertApplicationAction} submitLabel="إنشاء الحساب">
              <input type="hidden" name="id" value={a.id} />
              <TextField name="username" label="اسم المستخدم للدخول" required dir="ltr" defaultValue={suggested} className="sm:col-span-2" />
            </DialogForm>
          ) : null}
        </>} />
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Section title="بيانات المتقدم">
          <DetailList items={[
            ["الحالة", <StatusBadge key="s" map={APP_STATUS} value={a.status} />],
            ["الهاتف", <span key="p" dir="ltr">{a.phone}</span>],
            ["واتساب", <span key="w" dir="ltr">{a.whatsapp ?? "نفس الهاتف"}</span>],
            ["المحافظة / المنطقة", `${a.governorate}${a.area ? " — " + a.area : ""}`],
            ["العمر", a.age ?? "—"],
            ["خبرة مبيعات", a.has_sales_experience ? "نعم" : "لا"],
            ["وسيلة نقل", a.has_transport ? "نعم" : "لا"],
            ["أوقات العمل", a.availability ?? "—"],
            ["السيرة الذاتية", a.cv_file_id ? <a key="cv" href={`/api/files/${a.cv_file_id}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-primary hover:underline"><FileText className="size-4" /> فتح الملف</a> : "لم تُرفق"],
          ]} />
          <div className="mt-5 grid gap-4 text-sm">
            <div><p className="text-muted-foreground">الخبرات</p><p className="mt-1 whitespace-pre-line">{a.experience || "—"}</p></div>
            <div><p className="text-muted-foreground">سبب الرغبة بالانضمام</p><p className="mt-1 whitespace-pre-line">{a.motivation || "—"}</p></div>
          </div>
        </Section>
        <Section title="المراجعة">
          {a.status === "converted" ? <p className="text-sm text-success">تم إنشاء حساب لهذا المتقدم.</p> : (
            <ActionForm action={reviewApplicationAction}>
              <input type="hidden" name="id" value={a.id} />
              <SelectField name="status" label="الحالة" defaultValue={a.status} options={{ new: "جديد", reviewing: "قيد المراجعة", interview: "مقابلة", accepted: "مقبول", rejected: "مرفوض" }} />
              <TextField name="interview_at" label="موعد المقابلة" type="datetime-local" defaultValue={toLocalInput(a.interview_at)} />
              <TextAreaField name="review_notes" label="ملاحظات المراجعة" rows={4} defaultValue={a.review_notes ?? ""} />
              <SubmitButton variant="fire">حفظ</SubmitButton>
            </ActionForm>
          )}
          {a.reviewer ? <p className="mt-3 text-xs text-muted-foreground">آخر مراجعة: {a.reviewer}</p> : null}
        </Section>
      </div>
    </>
  );
}
