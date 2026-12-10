"use client";

import type { ReactNode } from "react";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/shared/Breadcrumbs";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Button } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { StatusBanner } from "@/components/ui/StatusBanner";
import { getHub, type Tool } from "@/lib/tools";

export type ToolStatus = "idle" | "uploading" | "processing" | "success" | "error";

export interface ToolPageProps {
  tool: Tool;
  breadcrumbOverride?: BreadcrumbItem[];
  dropzone?: ReactNode;
  options?: ReactNode;
  result?: ReactNode;
  primaryAction: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
  };
  status: ToolStatus;
  error?: string | null;
  progress?: number;
  busyLabel?: string;
  onCancel?: () => void;
}

export function ToolPage({
  tool,
  breadcrumbOverride,
  dropzone,
  options,
  result,
  primaryAction,
  status,
  error,
  progress,
  busyLabel,
  onCancel,
}: ToolPageProps) {
  const hub = getHub(tool.hub);
  const tint = HUB_TINT_CLASSES[tool.hub];

  const breadcrumbs: BreadcrumbItem[] = breadcrumbOverride ?? [
    { label: "Home", href: "/" },
    ...(hub ? [{ label: hub.name, href: hub.route }] : []),
    { label: tool.name },
  ];

  const isBusy = status === "uploading" || status === "processing";

  return (
    <div className="mx-auto w-full max-w-[760px] space-y-5">
      <Breadcrumbs items={breadcrumbs} />

      <header className="flex items-start gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={tool.icon} className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {tool.name}
          </h1>
          <p className="text-sm text-muted">{tool.description}</p>
        </div>
      </header>

      {dropzone && (
        <div className="rounded-card border border-border bg-surface p-5 shadow-card">
          {dropzone}
        </div>
      )}

      {options && (
        <div className="rounded-card border border-border bg-surface p-5 shadow-card space-y-4">
          {options}
        </div>
      )}

      <div className="sticky bottom-2 z-10 sm:static">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          disabled={primaryAction.disabled || isBusy}
          loading={primaryAction.loading ?? isBusy}
          onClick={primaryAction.onClick}
        >
          {primaryAction.label}
        </Button>
      </div>

      {isBusy && (
        <div className="rounded-card border border-border bg-surface p-4 shadow-card flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1 min-w-0">
            <ProgressBar
              value={progress}
              label={
                busyLabel ??
                (status === "uploading"
                  ? "Uploading document..."
                  : "Processing document...")
              }
            />
          </div>
          {onCancel && (
            <Button variant="secondary" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      )}

      {status === "error" && error && (
        <StatusBanner variant="danger" title="Could not complete" message={error} />
      )}

      {result}
    </div>
  );
}
