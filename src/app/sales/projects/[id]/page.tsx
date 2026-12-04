import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/dal";
import { getProject } from "@/lib/projects";
import { PageHeader } from "@/components/dashboard/stat-card";
import { ProjectView } from "@/components/projects/project-view";
import { WaButton } from "@/components/admin/wa-button";

export default async function SalesProject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const me = await requireRole(["sales_rep", "sales_manager"]);
  const data = await db.asUser(me.id, (q) => getProject(q, id)); // RLS: only own / team projects are visible
  if (!data) notFound();
  const { p } = data;
  return (
    <>
      <PageHeader title={p.business} description={`${p.code} · ${p.owner}`}
        actions={<WaButton phone={p.whatsapp ?? p.phone} text={`مرحباً ${p.owner}، معك ${me.full_name} من فريق Phoenix بخصوص مشروع ${p.business}.`} />} />
      <ProjectView data={data} />
    </>
  );
}
