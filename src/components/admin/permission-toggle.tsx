"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { togglePermissionAction } from "@/app/admin/users/actions";
import { cn } from "@/lib/utils";

export function PermissionToggle({ role, permission, enabled }: { role: string; permission: string; enabled: boolean }) {
  const [optimistic, set] = useOptimistic(enabled);
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      aria-label={`${permission} — ${role}`}
      disabled={pending}
      onClick={() =>
        start(async () => {
          set(!optimistic);
          const fd = new FormData();
          fd.set("role", role); fd.set("permission", permission); fd.set("enabled", String(!optimistic));
          const r = await togglePermissionAction(undefined, fd);
          if (!r?.ok) toast.error(r?.error ?? "تعذر التحديث");
        })
      }
      className={cn("relative inline-flex h-6 w-11 items-center rounded-full transition-colors", optimistic ? "bg-fire" : "bg-muted")}
    >
      <span className={cn("inline-block size-5 rounded-full bg-white shadow transition-transform", optimistic ? "-translate-x-5.5" : "-translate-x-0.5")} />
    </button>
  );
}
