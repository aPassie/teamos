// form field primitives — label, text input, textarea
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

const CONTROL =
  "block w-full rounded-2xl border border-foreground/10 bg-foreground/[0.02] px-4 py-2.5 text-sm text-foreground placeholder:text-foreground/30 outline-none transition-all focus:border-soothing-accent/50 focus:bg-card";

export function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="text-xs font-bold uppercase tracking-wider text-foreground/70">{children}</label>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function TextInput({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${CONTROL} ${className}`} />;
}

export function TextArea({ className = "", ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${CONTROL} ${className}`} />;
}
