"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Button, type ButtonProps } from "@/components/ui/button";
import { SubmitButton } from "@/components/auth/submit-button";
import type { ActionState } from "@/lib/actions";
import { ActionForm } from "./action-form";

/** A button that opens a dialog containing a server-action form. */
export function DialogForm({
  trigger, triggerProps, title, description, action, submitLabel = "حفظ", children, wide, destructive, redirectTo,
}: {
  trigger: React.ReactNode;
  triggerProps?: ButtonProps;
  title: string;
  description?: string;
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  submitLabel?: string;
  children?: React.ReactNode;
  wide?: boolean;
  destructive?: boolean;
  redirectTo?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" {...triggerProps}>{trigger}</Button>
      </DialogTrigger>
      <DialogContent title={title} description={description} wide={wide}>
        <ActionForm action={action} onSuccess={(s) => { if (!s?.secret) setOpen(false); }} redirectTo={redirectTo} className="sm:grid-cols-2">
          {children}
          <div className="flex gap-2 sm:col-span-2">
            <SubmitButton variant={destructive ? "destructive" : "fire"}>{submitLabel}</SubmitButton>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>إلغاء</Button>
          </div>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
