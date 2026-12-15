"use client";

import { ArrowRight, BookmarkPlus, CheckCircle2, Download, RotateCcw } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { FileActionsSheet } from "@/components/shared/FileActionsSheet";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useRecent } from "@/features/recent/RecentProvider";
import { fileTypeLabel, formatBytes } from "@/lib/files";
import { getToolByRoute, getToolsForFile } from "@/lib/tools";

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
  const pathname = usePathname();
  const recent = useRecent();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savedToRecent, setSavedToRecent] = useState(false);
  const registeredBlobRef = useRef<Blob | null>(null);

  const resultFile = useMemo(() => {
    if (!blob) return null;
    return new File([blob], filename, {
      type: blob.type || mimeType || "application/octet-stream",
    });
  }, [blob, filename, mimeType]);

  const hasFollowUpTools = useMemo(() => {
    if (!resultFile) return false;
    return getToolsForFile(resultFile).length > 0;
  }, [resultFile]);

  useEffect(() => {
    if (!blob || pathname?.startsWith("/dev")) return;
    if (registeredBlobRef.current === blob) return;
    registeredBlobRef.current = blob;
    const sourceTool = pathname ? getToolByRoute(pathname) : undefined;
    recent.addResult(blob, filename, {
      sourceToolId: sourceTool?.id,
      sourceLabel: sourceTool?.name,
    });
    const id = requestAnimationFrame(() => setSavedToRecent(true));
    return () => cancelAnimationFrame(id);
  }, [blob, filename, pathname, recent]);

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

        {(onContinue || hasFollowUpTools) && (
          <Button
            variant="secondary"
            rightIcon={<ArrowRight className="h-4 w-4" />}
            onClick={() => {
              if (onContinue) {
                onContinue();
              } else {
                setSheetOpen(true);
              }
            }}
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

      {savedToRecent && (
        <p className="text-xs text-muted">
          {recent.enabled
            ? "Saved to Recent documents"
            : "Added to Recent documents for this session"}
        </p>
      )}

      <FileActionsSheet
        open={sheetOpen}
        file={resultFile}
        title="What do you want to do with this file?"
        onClose={() => setSheetOpen(false)}
      />
    </section>
  );
}
