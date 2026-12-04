"use client";

import { Label } from "@/components/ui/label";
import { Input, Select, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useFieldError } from "./action-form";

type Base = { name: string; label: string; required?: boolean; hint?: string; className?: string };

function Wrap({ name, label, required, hint, className, children }: Base & { children: React.ReactNode }) {
  const error = useFieldError(name);
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={`f-${name}`}>
        {label}
        {required ? <span className="text-primary"> *</span> : null}
      </Label>
      {children}
      {error ? <p id={`f-${name}-error`} className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function TextField({ name, label, required, hint, className, ...props }: Base & Omit<React.ComponentProps<"input">, "name">) {
  const error = useFieldError(name);
  return (
    <Wrap {...{ name, label, required, hint, className }}>
      <Input id={`f-${name}`} name={name} required={required} aria-invalid={error ? true : undefined} {...props} />
    </Wrap>
  );
}

export function TextAreaField({ name, label, required, hint, className, ...props }: Base & Omit<React.ComponentProps<"textarea">, "name">) {
  const error = useFieldError(name);
  return (
    <Wrap {...{ name, label, required, hint, className }}>
      <Textarea id={`f-${name}`} name={name} required={required} aria-invalid={error ? true : undefined} {...props} />
    </Wrap>
  );
}

export function SelectField({
  name, label, required, hint, className, options, placeholder, ...props
}: Base & Omit<React.ComponentProps<"select">, "name"> & { options: { value: string; label: string }[] | Record<string, string>; placeholder?: string }) {
  const error = useFieldError(name);
  const opts = Array.isArray(options) ? options : Object.entries(options).map(([value, label]) => ({ value, label }));
  return (
    <Wrap {...{ name, label, required, hint, className }}>
      <Select id={`f-${name}`} name={name} required={required} aria-invalid={error ? true : undefined} {...props}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </Select>
    </Wrap>
  );
}

export function CheckField({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-md)] border border-border bg-card px-3 py-2.5 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 size-4 accent-[var(--primary)]" />
      <span>{label}{hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}</span>
    </label>
  );
}
