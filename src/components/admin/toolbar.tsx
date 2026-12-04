import Link from "next/link";
import { Search } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Filter = { name: string; label: string; options: Record<string, string>; value?: string };

/** GET-form search & filters — state lives in the URL so lists are shareable and server-rendered. */
export function Toolbar({ q, filters = [], children, extra }: { q?: string; filters?: Filter[]; children?: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <form className="flex flex-1 flex-wrap items-end gap-2" role="search">
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="بحث…" className="pr-9" aria-label="بحث" />
        </div>
        {filters.map((f) => (
          <Select key={f.name} name={f.name} defaultValue={f.value ?? ""} aria-label={f.label} className="w-auto min-w-36">
            <option value="">{f.label}: الكل</option>
            {Object.entries(f.options).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        ))}
        {extra}
        <Button type="submit" variant="secondary">تطبيق</Button>
      </form>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function Pagination({ page, pageSize, total, params }: { page: number; pageSize: number; total: number; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return <p className="mt-3 text-xs text-muted-foreground">{total} نتيجة</p>;
  const href = (p: number) => "?" + new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), page: String(p) } as Record<string, string>).toString();
  return (
    <nav aria-label="الصفحات" className="mt-4 flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{total} نتيجة · صفحة {page} من {pages}</span>
      <div className="flex gap-2">
        {page > 1 ? <Button asChild size="sm" variant="outline"><Link href={href(page - 1)}>السابق</Link></Button> : null}
        {page < pages ? <Button asChild size="sm" variant="outline"><Link href={href(page + 1)}>التالي</Link></Button> : null}
      </div>
    </nav>
  );
}

export function pageOf(sp: { page?: string }, size = 25) {
  const page = Math.max(1, Number(sp.page) || 1);
  return { page, limit: size, offset: (page - 1) * size };
}
