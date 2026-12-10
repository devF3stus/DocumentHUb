import { useId } from "react";

export interface ProgressBarProps {
  value?: number;
  label?: string;
}

export function ProgressBar({
  value,
  label = "Processing progress",
}: ProgressBarProps) {
  const isDeterminate = typeof value === "number" && Number.isFinite(value);
  const clamped = isDeterminate ? Math.max(0, Math.min(100, Math.round(value))) : 0;
  const labelId = useId();

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span id={labelId} className="font-medium text-text">
          {label}
        </span>
        {isDeterminate && <span className="text-muted">{clamped}%</span>}
      </div>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={isDeterminate ? clamped : undefined}
        className="h-2.5 w-full overflow-hidden rounded-full bg-surface-2 border border-border"
      >
        {isDeterminate ? (
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${clamped}%` }}
          />
        ) : (
          <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
        )}
      </div>
    </div>
  );
}
