"use client";

import type { ButtonHTMLAttributes } from "react";

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

export function Chip({
  selected = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`inline-flex min-h-11 sm:min-h-9 items-center justify-center rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${
        selected
          ? "border-primary bg-primary-soft text-primary"
          : "border-border bg-surface-2 text-text hover:bg-primary-soft"
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
