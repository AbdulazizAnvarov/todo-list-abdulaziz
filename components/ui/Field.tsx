"use client";

import { forwardRef, useId, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/client";

interface FieldProps {
  label?: string;
  error?: string | null;
  hint?: string;
  className?: string;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & FieldProps>(
  function Input({ label, error, hint, className, id, ...props }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <FieldWrapper label={label} error={error} hint={hint} htmlFor={inputId} className={className}>
        <input ref={ref} id={inputId} className={cn("field", error && "border-red-400/60")} {...props} />
      </FieldWrapper>
    );
  }
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps>(
  function Textarea({ label, error, hint, className, id, ...props }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <FieldWrapper label={label} error={error} hint={hint} htmlFor={inputId} className={className}>
        <textarea ref={ref} id={inputId} className={cn("field", error && "border-red-400/60")} {...props} />
      </FieldWrapper>
    );
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & FieldProps>(
  function Select({ label, error, hint, className, id, children, ...props }, ref) {
    const autoId = useId();
    const inputId = id ?? autoId;
    return (
      <FieldWrapper label={label} error={error} hint={hint} htmlFor={inputId} className={className}>
        <select ref={ref} id={inputId} className={cn("field", error && "border-red-400/60")} {...props}>
          {children}
        </select>
      </FieldWrapper>
    );
  }
);

function FieldWrapper({
  label,
  error,
  hint,
  htmlFor,
  className,
  children,
}: FieldProps & { htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-xs font-medium text-muted">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-red-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted/80">{hint}</p>
      ) : null}
    </div>
  );
}
