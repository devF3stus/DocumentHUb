"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";
import type { ButtonSize, ButtonVariant } from "@/components/ui/Button";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-on-primary hover:bg-primary-hover border border-transparent",
  secondary:
    "bg-surface-2 text-text hover:bg-primary-soft border border-border",
  ghost:
    "bg-transparent text-text hover:bg-surface-2 border border-transparent",
  danger:
    "bg-danger-soft text-danger hover:opacity-90 border border-border",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-11 w-11 sm:h-9 sm:w-9",
  md: "h-11 w-11",
  lg: "h-12 w-12",
};

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  "aria-label": string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

export function IconButton({
  variant = "ghost",
  size = "md",
  className = "",
  type = "button",
  ref,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
