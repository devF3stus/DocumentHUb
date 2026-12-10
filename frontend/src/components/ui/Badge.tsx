import type { ReactNode } from "react";

export type BadgeVariant =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "pdf"
  | "convert"
  | "ocr"
  | "ai"
  | "workflows";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  success: "bg-success-soft text-success border-border",
  warning: "bg-warning-soft text-warning border-border",
  danger: "bg-danger-soft text-danger border-border",
  pdf: "bg-hub-pdf-soft text-hub-pdf border-border",
  convert: "bg-hub-convert-soft text-hub-convert border-border",
  ocr: "bg-hub-ocr-soft text-hub-ocr border-border",
  ai: "bg-hub-ai-soft text-hub-ai border-border",
  workflows: "bg-hub-workflow-soft text-hub-workflow border-border",
};

export interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

export function Badge({
  variant = "neutral",
  children,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${VARIANT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </span>
  );
}
