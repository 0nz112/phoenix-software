import { cn, formatDateTime } from "@/lib/utils";

export type Msg = { id: string; body: string; is_internal: boolean; created_at: Date; author: string; author_role: string };

export function TicketThread({ description, opener, openedAt, messages, viewerIsStaff }: { description: string; opener: string; openedAt: Date; messages: Msg[]; viewerIsStaff: boolean }) {
  const all: Msg[] = [{ id: "desc", body: description, is_internal: false, created_at: openedAt, author: opener, author_role: "customer" }, ...messages];
  return (
    <ol className="grid gap-3">
      {all.map((m) => {
        const fromCustomer = m.author_role === "customer";
        const mine = viewerIsStaff ? !fromCustomer : fromCustomer;
        return (
          <li key={m.id} className={cn("flex", mine ? "justify-start" : "justify-end")}>
            <div className={cn("max-w-[85%] rounded-2xl border px-4 py-3 text-sm",
              m.is_internal ? "border-dashed border-warning/50 bg-warning/10" : mine ? "border-primary/30 bg-primary/10" : "border-border bg-card")}>
              <p className="mb-1 text-xs text-muted-foreground"><bdi>{m.author}</bdi>{m.is_internal ? " · ملاحظة داخلية" : ""} · <bdi>{formatDateTime(m.created_at)}</bdi></p>
              <p className="whitespace-pre-line">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
