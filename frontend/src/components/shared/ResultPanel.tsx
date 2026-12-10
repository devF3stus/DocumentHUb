"use client";

import { ArrowRight, BookmarkPlus, CheckCircle2, Download, RotateCcw } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { fileTypeLabel, formatBytes } from "@/lib/files";

export interface ResultPanelProps {
  title: string;
  filename: string;
  fileSizeBytes?: number;
  mimeType?: string;
  blob?: Blob;
  downloadUrl?: string;
  textPreview?: ReactNode;
  onContinue?: () => void;
  onSaveToRecent?: () => void;
  onStartOver?: () => void;
}

export function ResultPanel({
  title,
  filename,
  fileSizeBytes,
  mimeType,
  blob,
  downloadUrl,
  textPreview,
  onContinue,
  onSaveToRecent,
  onStartOver,
}: ResultPanelProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      const id = requestAnimationFrame(() => setObjectUrl(null));
      return () => cancelAnimationFrame(id);
    }
    const created = URL.createObjectURL(blob);
    const id = requestAnimationFrame(() => setObjectUrl(created));
    return () => {
      cancelAnimationFrame(id);
      URL.revokeObjectURL(created);
    };
  }, [blob]);

  const resolvedUrl = downloadUrl ?? objectUrl;
  const displaySize =
    typeof fileSizeBytes === "number"
      ? fileSizeBytes
      : blob
      ? blob.size
      : undefined;

  return (
    <section
      aria-label="Result"
      className="rounded-card border border-border bg-surface p-5 space-y-4 shadow-card"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="text-base font-bold tracking-tight text-text">{title}</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <Badge variant="success">{fileTypeLabel(filename, mimeType)}</Badge>
            <span className="truncate font-medium text-text" title={filename}>
              {filename}
            </span>
            {typeof displaySize === "number" && (
              <span>&middot; {formatBytes(displaySize)}</span>
            )}
          </div>
        </div>
      </div>

      {textPreview && (
        <div className="rounded-sm border border-border bg-surface-2 p-3 text-xs text-text">
          {textPreview}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {resolvedUrl && (
          <a
            href={resolvedUrl}
            download={filename}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Download aria-hidden="true" className="h-4 w-4" />
            <span>Download</span>
          </a>
        )}

        {onSaveToRecent && (
          <Button
            variant="secondary"
            leftIcon={<BookmarkPlus className="h-4 w-4" />}
            onClick={onSaveToRecent}
          >
            Save to Recent
          </Button>
        )}

        {onContinue && (
          <Button
            variant="secondary"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={onContinue}
          >
            Do something else with this file
          </Button>
        )}

        {onStartOver && (
          <Button
            variant="ghost"
            leftIcon={<RotateCcw className="h-4 w-4" />}
            onClick={onStartOver}
          >
            Start over
          </Button>
        )}
      </div>
    </section>
  );
}
