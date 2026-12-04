"use client";

import { createContext, useActionState, useContext, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FormMessage } from "@/components/auth/form-message";
import type { ActionState } from "@/lib/actions";
import { cn } from "@/lib/utils";

const ErrCtx = createContext<Record<string, string>>({});
/** Field-level error from the nearest ActionForm. */
export const useFieldError = (name: string) => useContext(ErrCtx)[name];

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  onSuccess?: (s: ActionState) => void;
  /** Path to open on success; "{id}" is replaced by the returned id. */
  redirectTo?: string;
  resetOnSuccess?: boolean;
};

/** Server-action form with toast feedback, inline errors and router refresh. */
export function ActionForm({ action, children, className, onSuccess, redirectTo, resetOnSuccess }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef<ActionState>(undefined);
  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.ok) {
      toast.success(state.message ?? "تم الحفظ");
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
      if (state.secret) { router.refresh(); return; }
      if (redirectTo) router.push(redirectTo.replace("{id}", state.id ?? ""));
      else router.refresh();
    } else if (state.error) toast.error(state.error);
  }, [state, onSuccess, redirectTo, resetOnSuccess, router]);
  return (
    <ErrCtx.Provider value={state?.fieldErrors ?? {}}>
      <form ref={ref} action={formAction} noValidate className={cn("grid gap-4", className)}>
        {children}
        {state?.error && !state.ok ? <FormMessage error={state.error} /> : null}
        {state?.ok && state.secret ? (
          <div role="status" className="rounded-[var(--radius-md)] border border-warning/40 bg-warning/10 p-3 text-sm sm:col-span-2">
            <p className="font-semibold">كلمة المرور المؤقتة — انسخها الآن، لن تظهر مرة أخرى:</p>
            <p dir="ltr" className="mt-2 select-all rounded bg-background px-3 py-2 text-center font-mono text-base tracking-wider">{state.secret}</p>
            <p className="mt-2 text-xs text-muted-foreground">سيُطلب من المستخدم تغييرها عند أول دخول.</p>
          </div>
        ) : null}
      </form>
    </ErrCtx.Provider>
  );
}
