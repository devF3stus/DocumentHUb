"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";

export type StatusVariant = "info" | "success" | "warning" | "danger";

const STYLE_MAP: Record<StatusVariant, { container: string; iconColor: string }> = {
  info: {
    container: "bg-primary-soft text-text border-border",
    iconColor: "text-primary",
  },
  success: {
    container: "bg-success-soft text-success border-border",
    iconColor: "text-success",
  },
  warning: {
    container: "bg-warning-soft text-warning border-border",
    iconColor: "text-warning",
  },
  danger: {
    container: "bg-danger-soft text-danger border-border",
    iconColor: "text-danger",
  },
};

function StatusIcon({ variant }: { variant: StatusVariant }) {
  const cls = `h-5 w-5 shrink-0 ${STYLE_MAP[variant].iconColor}`;
  if (variant === "success") return <CheckCircle2 className={cls} />;
  if (variant === "warning") return <AlertTriangle className={cls} />;
  if (variant === "danger") return <AlertCircle className={cls} />;
  return <Info className={cls} />;
}

export interface StatusBannerProps {
  variant: StatusVariant;
  title?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  extra?: ReactNode;
}

export function StatusBanner({
  variant,
  title,
  message,
  actionLabel,
  onAction,
  onDismiss,
  extra,
}: StatusBannerProps) {
  return (
    <div
      role={variant === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-md border p-3.5 text-sm ${STYLE_MAP[variant].container}`}
    >
      <StatusIcon variant={variant} />
      <div className="flex-1 min-w-0 space-y-1">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        <p className="text-xs leading-relaxed break-words">{message}</p>
        {extra}
        {actionLabel && onAction && (
          <div className="pt-1">
            <Button size="sm" variant="secondary" onClick={onAction}>
              {actionLabel}
            </Button>
          </div>
        )}
      </div>
      {onDismiss && (
        <IconButton aria-label="Dismiss message" size="sm" onClick={onDismiss}>
          <X className="h-4 w-4" />
        </IconButton>
      )}
    </div>
  );
}
