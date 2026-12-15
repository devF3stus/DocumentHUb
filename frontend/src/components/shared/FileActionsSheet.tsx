"use client";

import { Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { HUB_TINT_CLASSES, ToolIcon } from "@/components/shared/ToolIcon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { useRecent, type RecentDoc } from "@/features/recent/RecentProvider";
import { fileTypeLabel, formatBytes, getExtension } from "@/lib/files";
import { useAiStatus } from "@/lib/hooks/useAiStatus";
import { usePendingFiles } from "@/lib/pendingFiles";
import { getToolsForFile, type HubId, type Tool } from "@/lib/tools";

export interface FileActionsSheetProps {
  open: boolean;
  file?: File | null;
  extraFiles?: File[];
  recentDoc?: RecentDoc | null;
  onlyHubs?: HubId[];
  title?: string;
  onClose: () => void;
  onReturnFocus?: () => void;
}

export function FileActionsSheet({
  open,
  file,
  extraFiles,
  recentDoc,
  onlyHubs,
  title,
  onClose,
  onReturnFocus,
}: FileActionsSheetProps) {
  const router = useRouter();
  const { setPendingFiles } = usePendingFiles();
  const { getFile, attachFile } = useRecent();
  const aiStatus = useAiStatus();

  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const reuploadRef = useRef<HTMLInputElement>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);

  const memoryFile = recentDoc ? getFile(recentDoc.id) : null;
  const resolvedFile = file ?? attachedFile ?? memoryFile ?? null;

  const displayName = resolvedFile?.name ?? recentDoc?.name ?? "Document";
  const displaySize = resolvedFile?.size ?? recentDoc?.size ?? 0;
  const displayMime = resolvedFile?.type ?? recentDoc?.mime ?? "";

  const aiUnavailable =
    !aiStatus.loading && (!aiStatus.available || aiStatus.quotaExhausted);

  useEffect(() => {
    if (!open) {
      const id = requestAnimationFrame(() => setAttachedFile(null));
      return () => cancelAnimationFrame(id);
    }
    const id = requestAnimationFrame(() => closeBtnRef.current?.focus());
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        onReturnFocus?.();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose, onReturnFocus]);

  const matchedGroups = useMemo(() => {
    const target = resolvedFile
      ? resolvedFile
      : recentDoc
      ? { name: recentDoc.name, type: recentDoc.mime }
      : null;
    if (!target) return [];
    const groups = getToolsForFile(target);
    if (onlyHubs && onlyHubs.length > 0) {
      return groups.filter((g) => onlyHubs.includes(g.hub.id));
    }
    return groups;
  }, [onlyHubs, recentDoc, resolvedFile]);

  const popularTools = useMemo(() => {
    const ext = getExtension(displayName);
    const allMatched = matchedGroups.flatMap((g) => g.tools);
    return allMatched
      .filter((t) => t.popularFor?.includes(ext))
      .slice(0, 4);
  }, [displayName, matchedGroups]);

  if (!open || (!resolvedFile && !recentDoc)) return null;

  const filesToPass =
    extraFiles && extraFiles.length > 0
      ? extraFiles
      : resolvedFile
      ? [resolvedFile]
      : [];

  const handleSelectTool = (tool: Tool) => {
    if (filesToPass.length === 0) return;
    setPendingFiles(filesToPass);
    onClose();
    router.push(tool.route);
  };

  const handleReuploadChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked || !recentDoc) return;
    attachFile(recentDoc.id, picked);
    setAttachedFile(picked);
  };

  const renderToolButton = (tool: Tool) => {
    const tint = HUB_TINT_CLASSES[tool.hub];
    const needsMore = (tool.minFiles ?? 1) > filesToPass.length;
    const isUnavail = Boolean(tool.requiresAi && aiUnavailable);

    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => handleSelectTool(tool)}
        className="flex min-h-11 items-start gap-3 rounded-card border border-border bg-surface p-3 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-sm ${tint.soft} ${tint.text}`}
        >
          <ToolIcon name={tool.icon} className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold tracking-tight text-text truncate">
              {tool.name}
            </span>
            {isUnavail ? (
              <Badge variant="warning">Unavailable</Badge>
            ) : (
              tool.requiresAi && <Badge variant="ai">AI</Badge>
            )}
          </div>
          <p className="text-xs text-muted line-clamp-2">{tool.description}</p>
          {needsMore && (
            <p className="text-[11px] font-medium text-primary">
              Add more files there
            </p>
          )}
        </div>
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-actions-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-text/40 p-0 sm:p-4"
    >
      <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-t-xl sm:rounded-xl border border-border bg-surface p-5 shadow-float space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {title && (
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {title}
              </p>
            )}
            <div className="flex items-center gap-2">
              <Badge variant="neutral">
                {fileTypeLabel(displayName, displayMime)}
              </Badge>
              <span className="text-xs text-muted">
                {formatBytes(displaySize)}
                {extraFiles && extraFiles.length > 1
                  ? ` (+${extraFiles.length - 1} more)`
                  : ""}
              </span>
            </div>
            <h2
              id="file-actions-sheet-title"
              title={displayName}
              className="text-base font-bold tracking-tight text-text truncate"
            >
              {displayName}
            </h2>
          </div>

          <IconButton
            ref={closeBtnRef}
            aria-label="Close file actions"
            onClick={() => {
              onClose();
              onReturnFocus?.();
            }}
          >
            <X className="h-4 w-4" />
          </IconButton>
        </div>

        {!resolvedFile ? (
          <div className="rounded-sm border border-border bg-surface-2 p-4 space-y-3">
            <p className="text-sm font-semibold text-text">
              Re-upload to use this file
            </p>
            <p className="text-xs text-muted leading-relaxed">
              Your files stay private and aren&apos;t saved across page reloads.
              Select this file again to send it to another tool.
            </p>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => reuploadRef.current?.click()}
            >
              Choose file
            </Button>
            <input
              ref={reuploadRef}
              type="file"
              accept={recentDoc?.extension || undefined}
              onChange={handleReuploadChange}
              className="sr-only"
            />
          </div>
        ) : matchedGroups.length > 0 ? (
          <div className="space-y-4">
            {popularTools.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  Popular for this file
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {popularTools.map((tool) => renderToolButton(tool))}
                </div>
              </div>
            )}

            {matchedGroups.map((group) => (
              <div key={group.hub.id} className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">
                  {group.hub.name}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.tools.map((tool) => renderToolButton(tool))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-sm border border-border bg-surface-2 p-3 text-xs text-muted">
            No tools match this file type yet. Supported types: PDF, DOCX, PNG,
            JPG, TIFF, and TXT.
          </p>
        )}
      </div>
    </div>
  );
}
