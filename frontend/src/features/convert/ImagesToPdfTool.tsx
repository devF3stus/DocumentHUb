"use client";

import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { FromToBadges } from "@/components/shared/FromToBadges";
import { ImageThumbnail } from "@/components/shared/ImageThumbnail";
import { ResultPanel } from "@/components/shared/ResultPanel";
import { ToolPage } from "@/components/shared/ToolPage";
import { IconButton } from "@/components/ui/IconButton";
import { imagesToPdf } from "@/features/convert/api";
import { getOutputFilename } from "@/lib/files";
import { normalizeImageOrientation } from "@/lib/imageOrientation";
import type { Tool } from "@/lib/tools";
import { usePendingToolFiles } from "@/lib/usePendingToolFiles";
import { useToolRun } from "@/lib/useToolRun";

export function ImagesToPdfTool({ tool }: { tool: Tool }) {
  const [files, setFiles] = useState<File[]>([]);
  const { status, progress, result, error, run, reset } = useToolRun();

  const handlePending = useCallback((loaded: File[]) => {
    setFiles(loaded);
  }, []);
  usePendingToolFiles(tool, handlePending);

  const moveAt = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setFiles(copy);
    reset();
  };

  const removeAt = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
    reset();
  };

  return (
    <ToolPage
      tool={tool}
      status={status}
      progress={progress}
      error={error}
      dropzone={
        <div className="space-y-3">
          <FromToBadges from="PNG / JPG" to="PDF" />
          <FileDropzone
            label="Images to combine into PDF (in order)"
            value={files}
            onChange={(next) => {
              setFiles(next);
              reset();
            }}
            accept={tool.accepts}
            multiple
            minFiles={1}
            orderMatters
          />
        </div>
      }
      options={
        files.length > 0 ? (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted">
              {files.length} {files.length === 1 ? "image" : "images"} &rarr; 1 PDF
              with {files.length} {files.length === 1 ? "page" : "pages"}
            </p>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {files.map((imgFile, idx) => (
                <div
                  key={`${imgFile.name}-${imgFile.size}-${idx}`}
                  className="space-y-1.5 rounded-md border border-border bg-surface p-2"
                >
                  <div className="relative">
                    <ImageThumbnail file={imgFile} />
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-on-primary">
                      {idx + 1}
                    </span>
                  </div>
                  <p
                    title={imgFile.name}
                    className="truncate text-xs font-medium text-text"
                  >
                    {imgFile.name}
                  </p>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      <IconButton
                        aria-label={`Move ${imgFile.name} earlier`}
                        size="sm"
                        variant="secondary"
                        disabled={idx === 0}
                        onClick={() => moveAt(idx, -1)}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton
                        aria-label={`Move ${imgFile.name} later`}
                        size="sm"
                        variant="secondary"
                        disabled={idx === files.length - 1}
                        onClick={() => moveAt(idx, 1)}
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </IconButton>
                    </div>
                    <IconButton
                      aria-label={`Remove ${imgFile.name}`}
                      size="sm"
                      onClick={() => removeAt(idx)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : undefined
      }
      primaryAction={{
        label: files.length > 0 ? "Create PDF" : "Add at least 1 image",
        disabled: files.length === 0,
        onClick: () => {
          void run(async ({ signal }) => {
            const normalized = await Promise.all(
              files.map((img) => normalizeImageOrientation(img))
            );
            return imagesToPdf(normalized, signal);
          });
        },
      }}
      result={
        result ? (
          <ResultPanel
            title="Your PDF is ready"
            filename={getOutputFilename(files, tool, result.filename, "pdf")}
            blob={result.blob}
            onStartOver={() => {
              setFiles([]);
              reset();
            }}
          />
        ) : undefined
      }
    />
  );
}
