"use client";

import type {
  InputHTMLAttributes,
  LabelHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

export function Label({
  className = "",
  children,
  ...rest
}: LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={`block text-xs font-semibold text-text ${className}`.trim()}
      {...rest}
    >
      {children}
    </label>
  );
}

export function HelperText({
  id,
  children,
  className = "",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p id={id} className={`text-xs text-muted ${className}`.trim()}>
      {children}
    </p>
  );
}

export function FieldError({
  id,
  children,
  className = "",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p id={id} role="alert" className={`text-xs font-medium text-danger ${className}`.trim()}>
      {children}
    </p>
  );
}

const CONTROL_BASE =
  "w-full rounded-sm border bg-surface-2 px-3 py-2 text-sm text-text placeholder:text-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  describedById?: string;
}

export function Input({
  hasError = false,
  describedById,
  className = "",
  ...rest
}: InputProps) {
  return (
    <input
      aria-invalid={hasError || undefined}
      aria-describedby={describedById}
      className={`${CONTROL_BASE} min-h-11 ${
        hasError ? "border-danger bg-danger-soft/40" : "border-border"
      } ${className}`.trim()}
      {...rest}
    />
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
  describedById?: string;
}

export function Textarea({
  hasError = false,
  describedById,
  className = "",
  ...rest
}: TextareaProps) {
  return (
    <textarea
      aria-invalid={hasError || undefined}
      aria-describedby={describedById}
      className={`${CONTROL_BASE} ${
        hasError ? "border-danger bg-danger-soft/40" : "border-border"
      } ${className}`.trim()}
      {...rest}
    />
  );
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
  describedById?: string;
}

export function Select({
  hasError = false,
  describedById,
  className = "",
  children,
  ...rest
}: SelectProps) {
  return (
    <select
      aria-invalid={hasError || undefined}
      aria-describedby={describedById}
      className={`${CONTROL_BASE} min-h-11 ${
        hasError ? "border-danger bg-danger-soft/40" : "border-border"
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </select>
  );
}
