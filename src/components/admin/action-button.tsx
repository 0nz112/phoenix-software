"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/actions";

/** One-click server action with optional confirmation dialog. */
export function ActionButton({
  action, fields, children, confirm, confirmLabel = "تأكيد", ...props
}: ButtonProps & { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; fields: Record<string, string>; confirm?: string; confirmLabel?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = () =>
    start(async () => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(fields)) fd.set(k, v);
      const r = await action(undefined, fd);
      if (r?.ok) { toast.success(r.message ?? "تم"); router.refresh(); }
      else toast.error(r?.error ?? "تعذر التنفيذ");
    });
  const btn = (onClick?: () => void) => (
    <Button size="sm" variant="outline" disabled={pending} onClick={onClick} {...props}>
      {pending ? <Loader2 className="animate-spin" /> : null}
      {children}
    </Button>
  );
  if (!confirm) return btn(run);
  return (
    <Dialog>
      <DialogTrigger asChild>{btn()}</DialogTrigger>
      <DialogContent title="تأكيد الإجراء" description={confirm}>
        <div className="flex gap-2">
          <DialogClose asChild><Button variant={props.variant === "destructive" ? "destructive" : "fire"} onClick={run}>{confirmLabel}</Button></DialogClose>
          <DialogClose asChild><Button variant="ghost">إلغاء</Button></DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
