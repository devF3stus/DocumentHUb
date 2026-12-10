import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";

export function Spinner({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const sizeClass =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";
  return <Loader2 aria-hidden="true" className={`${sizeClass} animate-spin`} />;
}

export function Skeleton({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-sm bg-surface-2 ${className}`}
    />
  );
}

export interface EmptyStateAction {
  label: string;
  onClick?: () => void;
  href?: string;
  variant?: "primary" | "secondary";
}

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  message: string;
  actions?: EmptyStateAction[];
}

export function EmptyState({
  icon,
  title,
  message,
  actions = [],
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-border bg-surface p-8 text-center shadow-card">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-md bg-primary-soft text-primary">
        {icon}
      </div>
      <h3 className="text-base font-bold tracking-tight text-text">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-muted leading-relaxed">{message}</p>
      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {actions.slice(0, 2).map((act) => (
            <Button
              key={act.label}
              variant={act.variant ?? "primary"}
              size="sm"
              href={act.href}
              onClick={act.onClick}
            >
              {act.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
